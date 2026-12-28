package com.iam.common.core.xss;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.regex.Pattern;

/** 与 JSON 入口使用同一纯文本策略，允许普通大小比较符。 */
public class XssValidator implements ConstraintValidator<Xss, String> {
    private static final Pattern TAG = Pattern.compile("<(?:/?[a-zA-Z]|[!?])[^<>]*>");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        return !containsHtml(value);
    }

    public static boolean containsHtml(String value) {
        return value != null && TAG.matcher(value).find();
    }
}
