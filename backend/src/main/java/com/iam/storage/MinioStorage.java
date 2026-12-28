package com.iam.storage;

import io.minio.*;
import io.minio.errors.ErrorResponseException;
import io.minio.errors.MinioException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;

@Component
@ConditionalOnProperty(name = "iam.storage.provider", havingValue = "minio", matchIfMissing = true)
public class MinioStorage implements ObjectStorage, AutoCloseable {
    private final MinioClient client;
    private final String bucket;
    private final boolean createBucket;

    public MinioStorage(@Value("${iam.storage.minio.endpoint}") String endpoint,
                        @Value("${iam.storage.minio.access-key}") String accessKey,
                        @Value("${iam.storage.minio.secret-key}") String secretKey,
                        @Value("${iam.storage.minio.bucket:iam-private}") String bucket,
                        @Value("${iam.storage.minio.create-bucket:false}") boolean createBucket) {
        this.bucket = bucket;
        this.createBucket = createBucket;
        client = MinioClient.builder().endpoint(endpoint).credentials(accessKey, secretKey).build();
        client.setTimeout(2000, 5000, 5000);
    }

    @Override
    public void put(String key, InputStream content, long size, String contentType) throws IOException {
        try {
            // 演示环境按需建桶。多个 IAM 实例首次上传时可能同时发现桶不存在。
            if (createBucket && !client.bucketExists(BucketExistsArgs.builder().bucket(bucket).build())) {
                try {
                    client.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
                } catch (ErrorResponseException ex) {
                    if (!"BucketAlreadyOwnedByYou".equals(ex.errorResponse().code())) {
                        throw ex;
                    }
                }
            }
            client.putObject(PutObjectArgs.builder().bucket(bucket).object(key)
                    .stream(content, size, -1L).contentType(contentType).build());
        } catch (MinioException ex) {
            throw new IOException("对象写入失败", ex);
        }
    }

    @Override
    public Optional<InputStream> open(String key) throws IOException {
        try {
            return Optional.of(client.getObject(GetObjectArgs.builder().bucket(bucket).object(key).build()));
        } catch (MinioException ex) {
            if (ex instanceof ErrorResponseException response) {
                String code = response.errorResponse().code();
                if ("NoSuchKey".equals(code) || (createBucket && "NoSuchBucket".equals(code))) {
                    return Optional.empty();
                }
            }
            throw new IOException("对象读取失败", ex);
        }
    }

    @Override
    public void delete(String key) throws IOException {
        try {
            client.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(key).build());
        } catch (MinioException ex) {
            if (createBucket && ex instanceof ErrorResponseException response
                    && "NoSuchBucket".equals(response.errorResponse().code())) {
                return;
            }
            throw new IOException("对象删除失败", ex);
        }
    }

    @Override
    public void close() throws Exception {
        client.close();
    }
}
