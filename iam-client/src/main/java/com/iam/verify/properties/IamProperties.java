package com.iam.verify.properties;

import lombok.Data;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.context.annotation.Configuration;

/**
 * iam 配置
 *
 * @author unfish
 */
@Configuration
@RefreshScope
@ConfigurationProperties(prefix = "iam.app")
@Data
public class IamProperties {
    private String code;
}
