package com.iam.common.response;

@lombok.Data
@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class OResult<T> {
    private String code;
    private String msg;

    public static OResult<Void> fail(String code, String msg) {
        OResult<Void> result = new OResult<>();
        result.code = code;
        result.msg = msg;
        return result;
    }

    public static OResult<Void> fail(String msg) {
        return fail("500", msg);
    }
}
