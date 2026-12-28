package com.iam.security.utils;

import com.iam.common.core.exception.ServiceException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PasswordPolicyTest {
    @Test
    void rejectsWeakOrIncompletePasswords() {
        for (String value : new String[]{
                "Qwer5678", "snow42!abc", "SNOW42!ABC", "Snow!ABC", "Snow 42!ABC",
                "@Admin1234", "Ab9!Ab9!", "LongCredential23!LongCredential"
        }) {
            assertThrows(ServiceException.class, () -> PasswordPolicy.validate(value));
        }
    }

    @Test
    void temporaryPasswordsUseTheSamePolicy() {
        for (int i = 0; i < 100; i++) {
            PasswordPolicy.validate(PasswordPolicy.temporary());
        }
    }
}
