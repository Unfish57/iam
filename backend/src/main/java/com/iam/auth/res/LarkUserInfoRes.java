package com.iam.auth.res;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

@Data
public class LarkUserInfoRes {

    private int code;

    private String msg;

    private DataInfo data;

    @Data
    public static class DataInfo {

        @JsonProperty("name")
        private String name;

        @JsonProperty("en_name")
        private String enName;

        @JsonProperty("avatar_url")
        private String avatarUrl;

        @JsonProperty("avatar_thumb")
        private String avatarThumb;

        @JsonProperty("avatar_middle")
        private String avatarMiddle;

        @JsonProperty("avatar_big")
        private String avatarBig;

        @JsonProperty("open_id")
        private String openId;

        @JsonProperty("union_id")
        private String unionId;

        private String email;

        @JsonProperty("enterprise_email")
        private String enterpriseEmail;

        @JsonProperty("user_id")
        private String userId;

        private String mobile;

        @JsonProperty("tenant_key")
        private String tenantKey;

        @JsonProperty("employee_no")
        private String employeeNo;
    }
}
