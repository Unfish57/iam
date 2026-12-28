package com.iam.security.utils;

import com.iam.common.core.constant.UserConstants;
import com.iam.common.core.exception.ServiceException;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 仅在设置新密码时执行，存量用户仍可用原密码登录后修改。
 *
 * @author unfish
 */
public final class PasswordPolicy {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String ALPHABET =
            "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-+";
    private static final Pattern FORMAT =
            Pattern.compile(
                    "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])[!-~]{8,"
                            + UserConstants.PASSWORD_MAX_LENGTH
                            + "}");
    private static final Pattern SIMPLE =
            Pattern.compile(
                    "[0-9]*(?:admin|administrator|password|passwd|qwerty|abc|abcd|abcdef|welcome|letmein|test|root|user)[0-9]*"
                            + "|[0-9]*(?:a|aa|ab)[0-9]+|(.{1,6})\\1+");

    private PasswordPolicy() {
    }

    public static void validate(String value) {
        if (value == null || !FORMAT.matcher(value).matches()) {
            throw new ServiceException("密码须为8至20位，包含大小写英文字母、数字和特殊字符，不能含空格", 400);
        }
        // 去掉标点后再匹配，避免仅在常见口令前后加一个符号即可通过。
        if (isSimple(value)) {
            throw new ServiceException("密码过于简单，请避免常见单词加数字或重复组合", 400);
        }
    }

    private static boolean isSimple(String value) {
        String compact = value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        return SIMPLE.matcher(compact).matches();
    }

    /**
     * 导入和飞书开户生成的临时密码也必须满足手工设置的规则。
     */
    public static String temporary() {
        String value;
        do {
            StringBuilder buffer = new StringBuilder(18);
            for (int i = 0; i < 18; i++) {
                buffer.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
            }
            value = buffer.toString();
        } while (!FORMAT.matcher(value).matches() || isSimple(value));
        return value;
    }
}
