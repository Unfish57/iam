package com.iam.gateway;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.context.annotation.EnableAspectJAutoProxy;

/**
 * 服务端只扫描本服务组件，接入端过滤器由独立的 iam-client 提供。
 *
 * @author unfish
 */
@EnableDiscoveryClient
@MapperScan("com.iam.data.mapper")
@EnableAspectJAutoProxy(exposeProxy = true)
@SpringBootApplication(scanBasePackages = "com.iam")
public class IamGatewayApplication {
    public static void main(String[] args) {
        SpringApplication.run(IamGatewayApplication.class, args);
    }
}
