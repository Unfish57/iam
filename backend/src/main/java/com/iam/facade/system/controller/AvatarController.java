package com.iam.facade.system.controller;

import com.iam.api.model.LoginUser;
import com.iam.common.core.web.domain.AjaxResult;
import com.iam.security.utils.SecurityUtils;
import com.iam.storage.ObjectStorage;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Iterator;

@RestController
@RequestMapping("/api/v1/system/user/profile/avatar")
public class AvatarController {
    private static final int MAX_BYTES = 1024 * 1024;
    private static final int MAX_SIDE = 1024;
    private static final int MAX_PNG = 5 * MAX_BYTES;
    private final ObjectStorage storage;

    public AvatarController(ObjectStorage storage) {
        this.storage = storage;
    }

    // 仅使用服务端会话中的用户 ID。固定对象键使更新无需同步数据库与登录缓存。
    private String key() {
        LoginUser login = SecurityUtils.getLoginUser();
        if (login == null || login.getSysUser() == null || login.getSysUser().getUserId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return "avatars/" + login.getSysUser().getUserId() + ".png";
    }

    @GetMapping
    public ResponseEntity<byte[]> read() throws IOException {
        try (InputStream stream = storage.open(key()).orElse(null)) {
            if (stream == null) {
                return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
            }
            byte[] content = stream.readNBytes(MAX_PNG + 1);
            if (content.length > MAX_PNG) {
                throw new IOException("头像内容超过上限");
            }
            return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                    .header("X-Content-Type-Options", "nosniff")
                    .contentType(MediaType.IMAGE_PNG).body(content);
        }
    }

    @PostMapping
    public AjaxResult upload(@RequestParam(value = "file", required = false) MultipartFile file)
            throws IOException {
        String objectKey = key();
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        }
        byte[] png = normalize(file);
        storage.put(objectKey, new ByteArrayInputStream(png), png.length, MediaType.IMAGE_PNG_VALUE);
        return AjaxResult.success();
    }

    // 解码前检查真实格式与像素上限，重编码去掉元数据和附加内容。
    private byte[] normalize(MultipartFile file) {
        try (InputStream input = file.getInputStream();
             var image = new MemoryCacheImageInputStream(input)) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(image);
            if (!readers.hasNext()) {
                throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
            }
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName();
                if (!"png".equalsIgnoreCase(format) && !"jpeg".equalsIgnoreCase(format)) {
                    throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
                }
                reader.setInput(image, true, true);
                if (reader.getWidth(0) > MAX_SIDE || reader.getHeight(0) > MAX_SIDE) {
                    throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
                }
                BufferedImage decoded = reader.read(0);
                var output = new ByteArrayOutputStream();
                ImageIO.write(decoded, "png", output);
                if (output.size() > MAX_PNG) {
                    throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
                }
                return output.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }

    @DeleteMapping
    public AjaxResult remove() throws IOException {
        storage.delete(key());
        return AjaxResult.success();
    }

    @ExceptionHandler(IOException.class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    public AjaxResult storageUnavailable() {
        return AjaxResult.error(503, "文件服务暂不可用");
    }
}
