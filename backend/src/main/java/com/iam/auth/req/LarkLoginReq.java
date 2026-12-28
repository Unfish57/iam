package com.iam.auth.req;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

/**
 * @author unfish
 */
@Data
public class LarkLoginReq {
    @JsonProperty("grant_type")
    private String grantType;

    @JsonProperty("client_id")
    private String clientId;

    @JsonProperty("client_secret")
    private String clientSecret;

    private String code;

    @JsonProperty("redirect_uri")
    private String redirectUri;
}
