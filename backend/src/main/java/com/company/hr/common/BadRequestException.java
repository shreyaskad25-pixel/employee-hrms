package com.company.hr.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class BadRequestException extends ApiException {

    public BadRequestException(String message) {
        super(HttpStatus.BAD_REQUEST, message, Map.of());
    }

    public BadRequestException(String field, String message) {
        super(HttpStatus.BAD_REQUEST, message, Map.of(field, message));
    }
}
