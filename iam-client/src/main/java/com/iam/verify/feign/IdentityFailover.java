package com.iam.verify.feign;

import feign.Capability;
import feign.Client;
import feign.Request;
import feign.Response;

import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.loadbalancer.LoadBalancerClient;
import org.springframework.cloud.loadbalancer.core.ServiceInstanceListSupplier;
import org.springframework.cloud.loadbalancer.support.LoadBalancerClientFactory;
import org.springframework.cloud.openfeign.loadbalancer.FeignBlockingLoadBalancerClient;
import org.springframework.cloud.openfeign.loadbalancer.LoadBalancerFeignRequestTransformer;
import org.springframework.util.ConcurrentLruCache;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * 只保护 IAM 身份查询。首选节点由 Spring Cloud 选出，备用节点从同一服务的 实例列表中选择，避免并发轮询时重试正好再次命中故障节点。
 *
 * @author unfish
 */
public final class IdentityFailover implements Capability {
    private static final Logger log = LoggerFactory.getLogger(IdentityFailover.class);
    private final LoadBalancerClient balancer;
    private final LoadBalancerClientFactory factory;
    private final List<LoadBalancerFeignRequestTransformer> transformers;
    private final FailoverPolicy policy;
    private volatile RuntimeState state;

    private record RuntimeState(FailoverPolicy.Settings settings, Request.Options timeouts,
                                ConcurrentLruCache<URI, CircuitBreaker> breakers) {
    }

    // 限制动态扩缩容留下的历史节点数。熔断状态只在当前客户端进程内共享。
    IdentityFailover(LoadBalancerClient balancer, LoadBalancerClientFactory factory,
                     List<LoadBalancerFeignRequestTransformer> transformers, FailoverPolicy policy) {
        this.balancer = balancer;
        this.factory = factory;
        this.transformers = transformers;
        this.policy = policy;
        this.state = create(policy.current(), null);
    }

    private RuntimeState runtime() {
        var snapshot = state;
        if (snapshot.settings.equals(policy.current())) return snapshot;
        synchronized (this) {
            var next = policy.current();
            if (!state.settings.equals(next)) state = create(next, state);
            return state;
        }
    }

    private RuntimeState create(FailoverPolicy.Settings settings, RuntimeState previous) {
        var timeouts = new Request.Options(settings.connect(), settings.read(), false);
        // 只调整超时时保留节点故障统计。隔离窗口改变才重建熔断器。
        if (previous != null && previous.settings.open().equals(settings.open()))
            return new RuntimeState(settings, timeouts, previous.breakers);
        var config =
                CircuitBreakerConfig.custom()
                        .slidingWindowSize(10)
                        .minimumNumberOfCalls(4)
                        .failureRateThreshold(50)
                        .waitDurationInOpenState(settings.open())
                        .permittedNumberOfCallsInHalfOpenState(2)
                        .build();
        var breakers = new ConcurrentLruCache<URI, CircuitBreaker>(
                256,
                uri -> {
                    var breaker = CircuitBreaker.of(uri.toString(), config);
                    breaker.getEventPublisher()
                            .onStateTransition(
                                    event ->
                                            log.info(
                                                    "IAM {} {}",
                                                    uri,
                                                    event.getStateTransition()));
                    return breaker;
                });
        return new RuntimeState(settings, timeouts, breakers);
    }

    @Override
    public Client enrich(Client original) {
        // 显式 URL 没有服务实例列表。保留原客户端的寻址和超时行为。
        if (!(original instanceof FeignBlockingLoadBalancerClient client)) return original;
        return (request, options) -> {
            URI uri = URI.create(request.url());
            if (!uri.getPath().endsWith("/getLoginInfo")) return original.execute(request, options);
            ServiceInstance first = balancer.choose(uri.getHost());
            if (first == null) return unavailable(request);
            var snapshot = runtime();
            return execute(snapshot,
                    client.getDelegate(),
                    request,
                    first,
                    () -> {
                        var supplier =
                                factory.getInstance(
                                        uri.getHost(), ServiceInstanceListSupplier.class);
                        if (supplier == null) return List.of();
                        return supplier.get()
                                .next()
                                .blockOptional(Duration.ofMillis(snapshot.timeouts.connectTimeoutMillis()))
                                .orElse(List.of());
                    });
        };
    }

    Response execute(
            Client transport,
            Request request,
            ServiceInstance first,
            Supplier<List<ServiceInstance>> alternatives) {
        return execute(runtime(), transport, request, first, alternatives);
    }

    private Response execute(RuntimeState snapshot, Client transport, Request request, ServiceInstance first, Supplier<List<ServiceInstance>> alternatives) {
        try {
            var response = attempt(snapshot, transport, request, first);
            if (response != null) return response;
        } catch (IOException ex) {
            log.debug("IAM 身份查询连接失败，重新选择实例 {}", first.getUri());
        }
        try {
            for (ServiceInstance other : alternatives.get()) {
                if (other.getUri().equals(first.getUri())) continue;
                var response = attempt(snapshot, transport, request, other);
                if (response != null) return response;
            }
        } catch (IOException | IllegalStateException ex) {
            log.warn("IAM 备用实例不可用: {}", ex.getClass().getSimpleName());
        }
        // 明确返回 503，避免上层把已经耗尽的两次尝试再次重放。
        return unavailable(request);
    }

    /**
     * null 表示该实例处于隔离状态，未发出网络请求。
     */
    private Response attempt(RuntimeState snapshot, Client transport, Request request, ServiceInstance instance)
            throws IOException {
        var breaker = snapshot.breakers.get(instance.getUri());
        if (!breaker.tryAcquirePermission()) return null;
        long start = System.nanoTime();
        try {
            URI url = balancer.reconstructURI(instance, URI.create(request.url()));
            Request routed =
                    Request.create(
                            request.httpMethod(),
                            url.toString(),
                            request.headers(),
                            request.body(),
                            request.charset(),
                            request.requestTemplate());
            for (var transformer : transformers)
                routed = transformer.transformRequest(routed, instance);
            Response response = transport.execute(routed, snapshot.timeouts);
            long elapsed = System.nanoTime() - start;
            // 已收到 HTTP 响应时不重放。401/403 是有效的鉴权结果。
            if (response.status() >= 500) {
                breaker.onError(
                        elapsed,
                        TimeUnit.NANOSECONDS,
                        new IOException("HTTP " + response.status()));
            } else {
                breaker.onSuccess(elapsed, TimeUnit.NANOSECONDS);
            }
            return response;
        } catch (IOException ex) {
            breaker.onError(System.nanoTime() - start, TimeUnit.NANOSECONDS, ex);
            throw ex;
        } catch (RuntimeException ex) {
            breaker.releasePermission();
            throw ex;
        }
    }

    private static Response unavailable(Request request) {
        return Response.builder().request(request).status(503).reason("IAM unavailable").build();
    }
}
