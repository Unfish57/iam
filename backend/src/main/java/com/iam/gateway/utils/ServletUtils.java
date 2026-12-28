package com.iam.gateway.utils;

import com.iam.common.core.constant.SecurityConstants;

import jakarta.servlet.http.HttpServletRequest;

public class ServletUtils {
    public static String getAppCode(HttpServletRequest request) {
        return request.getHeader(SecurityConstants.DETAILS_APP_CODE);
    }
}
