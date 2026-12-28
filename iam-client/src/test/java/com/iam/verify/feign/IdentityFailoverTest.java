package com.iam.verify.feign;

import static org.junit.jupiter.api.Assertions.*;

import feign.Client;
import feign.Request;
import feign.Response;

import org.junit.jupiter.api.Test;
import org.springframework.cloud.client.DefaultServiceInstance;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.loadbalancer.blocking.client.BlockingLoadBalancerClient;

import java.io.IOException;
import java.net.URI;

import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.cloud.context.environment.EnvironmentChangeEvent;

import java.util.Set;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

class IdentityFailoverTest {
    private final ServiceInstance a =
            new DefaultServiceInstance("a", "iam", "localhost", 18181, false);
    private final ServiceInstance b =
            new DefaultServiceInstance("b", "iam", "localhost", 18183, false);
    private final Request request =
            Request.create(
                    Request.HttpMethod.POST, "http://iam/getLoginInfo", Map.of(), null, null, null);
    private final StandardEnvironment environment = new StandardEnvironment();
    private final FailoverPolicy policy = new FailoverPolicy(environment);
    private final IdentityFailover guard = new IdentityFailover(
            new BlockingLoadBalancerClient(null), null, List.of(), policy);

    @Test
    void updatesLiveClientAndRejectsInvalidPolicy() {
        String key = "iam.failover.read-timeout";
        var event = new EnvironmentChangeEvent(Set.of(key));
        for (String value : List.of("950ms", "0ms", "invalid")) {
            environment.getPropertySources().addFirst(new MapPropertySource("update", Map.of(key, value)));
            policy.reload(event);
            assertEquals(200, guard.execute((req, options) -> {
                assertEquals(950, options.readTimeoutMillis());
                return response(200);
            }, request, a, List::of).status());
        }
    }

    private Response response(int status) {
        return Response.builder().request(request).status(status).build();
    }

    @Test
    void isolatesOnlyFailedNodeAndSkipsItOnRetry() {
        List<Integer> ports = new ArrayList<>();
        Client client =
                (req, options) -> {
                    assertEquals(300, options.connectTimeoutMillis());
                    assertEquals(800, options.readTimeoutMillis());
                    int port = URI.create(req.url()).getPort();
                    ports.add(port);
                    if (port == b.getPort()) throw new IOException("reset");
                    return response(200);
                };
        for (int i = 0; i < 8; i++) {
            assertEquals(200, guard.execute(client, request, b, () -> List.of(b, a)).status());
        }
        assertEquals(4, ports.stream().filter(p -> p == b.getPort()).count());
        assertEquals(8, ports.stream().filter(p -> p == a.getPort()).count());
    }

    @Test
    void authDenialsNeverOpenCircuitOrRetry() {
        for (int i = 0; i < 20; i++) {
            int status = i % 2 == 0 ? 401 : 403;
            assertEquals(
                    status,
                    guard.execute((r, o) -> response(status), request, b, () -> fail("拒绝响应不应重试"))
                            .status());
        }
    }

    @Test
    void serverErrorsOpenCircuitWithoutReplayingResponses() {
        for (int i = 0; i < 4; i++) {
            assertEquals(
                    500,
                    guard.execute((r, o) -> response(500), request, a, () -> fail("已收到响应"))
                            .status());
        }
        assertEquals(503, guard.execute((r, o) -> fail("节点应隔离"), request, a, List::of).status());
    }

    @Test
    void failsClosedAfterTwoDistinctAttempts() {
        List<Integer> ports = new ArrayList<>();
        var result =
                guard.execute(
                        (req, options) -> {
                            ports.add(URI.create(req.url()).getPort());
                            throw new IOException("timeout");
                        },
                        request,
                        b,
                        () -> List.of(b, a, a));
        assertEquals(503, result.status());
        assertEquals(List.of(18183, 18181), ports);
    }
}
