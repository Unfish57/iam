package com.iam.auth.utils;

import com.iam.common.core.exception.ServiceException;

import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

public class AESUtil {

    public static String decrypt(String key, String iv, String cipherTextBase64) throws Exception {
        if (key == null || iv == null || cipherTextBase64 == null) {
            throw new ServiceException("解密异常，请联系管理员");
        }

        byte[] encryptedBytes = Base64.getDecoder().decode(cipherTextBase64);
        Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
        SecretKeySpec keySpec = new SecretKeySpec(key.getBytes("UTF-8"), "AES");
        IvParameterSpec ivSpec = new IvParameterSpec(iv.getBytes("UTF-8"));
        cipher.init(Cipher.DECRYPT_MODE, keySpec, ivSpec);
        byte[] decrypted = cipher.doFinal(encryptedBytes);
        return new String(decrypted, "UTF-8");
    }

    public static String encrypt(String key, String iv, String plainText) throws Exception {
        if (key == null || iv == null || plainText == null) {
            throw new IllegalArgumentException("Key, IV, and plain text must not be null");
        }

        Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
        SecretKeySpec keySpec = new SecretKeySpec(key.getBytes("UTF-8"), "AES");
        IvParameterSpec ivSpec = new IvParameterSpec(iv.getBytes("UTF-8"));

        cipher.init(Cipher.ENCRYPT_MODE, keySpec, ivSpec);
        byte[] encrypted = cipher.doFinal(plainText.getBytes("UTF-8"));
        return Base64.getEncoder().encodeToString(encrypted);
    }
}
