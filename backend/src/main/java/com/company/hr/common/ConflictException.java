package com.company.hr.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ConflictException extends ApiException {

    public ConflictException(String message) {
        this(message, Map.of());
    }

    public ConflictException(String message, Map<String, String> fieldErrors) {
        super(HttpStatus.CONFLICT, message, fieldErrors);
    }
}
