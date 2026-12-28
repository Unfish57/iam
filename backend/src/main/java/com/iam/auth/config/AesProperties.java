package com.iam.auth.config;

import lombok.Data;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * @author unfish
 */
@Configuration
@Data
@ConfigurationProperties(prefix = "aes")
public class AesProperties {
    private String key;
    private String iv;
}
