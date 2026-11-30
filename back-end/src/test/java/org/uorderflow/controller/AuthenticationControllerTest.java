package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.uorderflow.dto.user.UserLoginDTO;
import org.uorderflow.dto.user.UserRegisterDTO;
import org.uorderflow.enums.user.UserRole;
import org.uorderflow.service.authentication.AuthenticationService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class dAuthenticationControllerTest {
    @Mock AuthenticationService authenticationService;

    @Test void loginReturnsOkAndHttpOnlyAccessCookie() {
        when(authenticationService.login(any())).thenReturn("jwt-token");
        var response = new AuthenticationController(authenticationService).login(new UserLoginDTO("a@b.com", "secret1"));
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getFirst(HttpHeaders.SET_COOKIE))
                .contains("access_token=jwt-token", "HttpOnly", "SameSite=Lax", "Max-Age=7200");
        verify(authenticationService).login(any());
    }

    @Test void logoutExpiresAccessCookie() {
        var response = new AuthenticationController(authenticationService).logout();
        assertThat(response.getStatusCode().value()).isEqualTo(204);
        assertThat(response.getHeaders().getFirst(HttpHeaders.SET_COOKIE)).contains("access_token=", "Max-Age=0");
    }

    @Test void registerReturnsCreatedAndDelegatesToService() {
        var response = new AuthenticationController(authenticationService)
                .register(new UserRegisterDTO("Ana", "a@b.com", "secret1", UserRole.WAITER));
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        verify(authenticationService).register(any());
    }
}
