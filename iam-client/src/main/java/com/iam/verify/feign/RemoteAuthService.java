package com.iam.verify.feign;

import com.iam.common.core.constant.SecurityConstants;
import com.iam.verify.model.LoginUser;
import com.iam.verify.model.SysOperLog;
import com.iam.verify.properties.IamProperties;

import feign.RequestInterceptor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cloud.client.loadbalancer.LoadBalancerClient;
import org.springframework.cloud.loadbalancer.support.LoadBalancerClientFactory;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.cloud.openfeign.loadbalancer.LoadBalancerFeignRequestTransformer;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.List;

/**
 * iam 服务调用
 *
 * @author unfish
 */
@FeignClient(
        value = "${iam.server.name:iam-service}",
        url = "${iam.server.url:}",
        contextId = "remoteAuthService",
        path = "${iam.server.prefix:/rpc/v1/iam}/inner/auth",
        configuration = RemoteAuthService.FeignConfig.class)
public interface RemoteAuthService {

    class FeignConfig {
        @Bean
        @ConditionalOnProperty(name = "iam.failover.enabled", havingValue = "true")
        public IdentityFailover identityFailover(
                LoadBalancerClient balancer,
                LoadBalancerClientFactory factory,
                List<LoadBalancerFeignRequestTransformer> transformers,
                FailoverPolicy policy) {
            return new IdentityFailover(balancer, factory, transformers, policy);
        }

        @Bean("innerRequestInterceptor")
        public RequestInterceptor innerRequestInterceptor(
                IamProperties iamProperties, @Value("${iam.rpc.secret}") String secret) {
            return template -> {
                // 仅向 IAM 转发当前用户的令牌。服务凭证由部署环境注入。
                template.header(SecurityConstants.RPC_SECRET, secret);
                template.header(
                        SecurityConstants.AUTHORIZATION_HEADER,
                        com.iam.common.core.utils.ServletUtils.getRequest()
                                .getHeader(SecurityConstants.AUTHORIZATION_HEADER));
                template.header(SecurityConstants.FROM_SOURCE, SecurityConstants.INNER);
                // 添加默认的appCode参数
                template.header(SecurityConstants.DETAILS_APP_CODE, iamProperties.getCode());
            };
        }
    }

    @PostMapping("/saveAsyncLog")
    void saveAsyncLog(@RequestBody SysOperLog sysOperLog);

    @PostMapping("/getLoginInfo")
    LoginUser getLoginInfo();
}
