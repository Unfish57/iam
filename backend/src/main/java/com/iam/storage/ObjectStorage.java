package com.iam.storage;

import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;

/** 私有对象存储。业务层负责鉴权和构造对象键，读取方负责关闭返回的流。 */
public interface ObjectStorage {
    void put(String key, InputStream content, long size, String contentType) throws IOException;

    /** 仅对象不存在时返回空，连接失败或无权访问应抛出异常。 */
    Optional<InputStream> open(String key) throws IOException;

    /** 幂等删除。 */
    void delete(String key) throws IOException;
}
