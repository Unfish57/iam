package com.iam.common.core.xss;

import tools.jackson.core.JacksonException;
import tools.jackson.core.JsonToken;
import tools.jackson.core.json.JsonFactory;

/**
 * 管理 API 接受纯文本。检查解码后的字段名和值，不改写密码、签名或数字精度。
 * 输出到 HTML 时仍由视图按上下文转义。
 */
public final class JsonTextPolicy {
    private static final JsonFactory JSON = JsonFactory.builder().build();

    private JsonTextPolicy() {
    }

    public static boolean accepts(byte[] body) {
        try (var parser = JSON.createParser(body)) {
            JsonToken token;
            while ((token = parser.nextToken()) != null) {
                if ((token == JsonToken.VALUE_STRING || token == JsonToken.PROPERTY_NAME)
                        && XssValidator.containsHtml(parser.getString())) {
                    return false;
                }
            }
            return true;
        } catch (JacksonException malformed) {
            return false;
        }
    }
}
