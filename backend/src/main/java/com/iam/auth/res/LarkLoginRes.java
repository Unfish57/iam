package com.iam.auth.res;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

@Data
public class LarkLoginRes {

    private Integer code;

    @JsonProperty("access_token")
    private String accessToken;

    @JsonProperty("expires_in")
    private Long expiresIn;

    @JsonProperty("refresh_token")
    private String refreshToken;

    @JsonProperty("refresh_token_expires_in")
    private Long refreshTokenExpiresIn;

    private String scope;

    @JsonProperty("token_type")
    private String tokenType;

    private String error;

    @JsonProperty("error_description")
    private String errorDescription;
}
