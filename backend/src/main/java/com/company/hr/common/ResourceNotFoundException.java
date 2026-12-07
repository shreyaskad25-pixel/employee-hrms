package com.company.hr.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends ApiException {

    public ResourceNotFoundException(String resource, long id) {
        super(HttpStatus.NOT_FOUND, "%s with ID %d was not found.".formatted(resource, id), Map.of());
    }
}
