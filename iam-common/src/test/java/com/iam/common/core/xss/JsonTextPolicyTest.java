package com.iam.common.core.xss;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class JsonTextPolicyTest {
    private boolean accepts(String json) {
        return JsonTextPolicy.accepts(json.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void keepsPlainTextAndNumericPrecision() {
        assertTrue(accepts("""
                {"items":["a < b > c", "价格 & 折扣", null], "id":9007199254740993}
                """));
        assertTrue(accepts(""));
    }

    @Test
    void rejectsMarkupInNestedStringsAndKeys() {
        assertFalse(accepts("{\"items\":[\"<b>标题</b>\"]}"));
        assertFalse(accepts("{\"<i>\":null}"));
        assertFalse(accepts("[\"\\u003cb\\u003e\"]"));
    }

    @Test
    void rejectsMalformedInput() {
        assertFalse(accepts("{"));
    }
}
