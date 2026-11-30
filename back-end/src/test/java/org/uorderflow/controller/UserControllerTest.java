package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.uorderflow.dto.user.*;
import org.uorderflow.enums.user.UserRole;
import org.uorderflow.model.User;
import org.uorderflow.service.user.UserService;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {
    @Mock UserService service;
    private UserResponseDTO response() { return new UserResponseDTO(2L, "Waiter", "w@test.com", "Waiter"); }

    @Test void findAllPassesFiltersPageAndAdminRole() {
        Authentication authentication = mock(Authentication.class);
        doReturn(List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))).when(authentication).getAuthorities();
        var page = Page.<UserResponseDTO>empty(); var pageable = PageRequest.of(0, 10);
        when(service.findAll(isNull(), isNull(), eq(pageable), eq(true))).thenReturn(page);
        assertThat(new UserController(service).findAll(null, null, pageable, authentication).getBody()).isSameAs(page);
        verify(service).findAll(isNull(), isNull(), eq(pageable), eq(true));
    }
    @Test void findByIdPassesAuthenticatedUserToService() {
        User logged = new User(2L, "Waiter", "w@test.com", "secret", UserRole.WAITER, false);
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(logged);
        when(service.findById(2L, logged)).thenReturn(response());
        assertThat(new UserController(service).findById(2L, authentication).getBody()).isEqualTo(response());
        verify(service).findById(2L, logged);
    }
    @Test void updateReturnsUpdatedUser() {
        when(service.update(eq(2L), any())).thenReturn(response());
        assertThat(new UserController(service).update(2L, new UserUpdateDTO(null, null, null)).getBody()).isEqualTo(response());
        verify(service).update(eq(2L), any());
    }
    @Test void deleteReturnsNoContent() {
        assertThat(new UserController(service).delete(2L).getStatusCode().value()).isEqualTo(204);
        verify(service).delete(2L);
    }
    @Test void updatePasswordReturnsNoContent() {
        assertThat(new UserController(service).updatePassword(2L, new UserPasswordUpdateDTO("secret1")).getStatusCode().value()).isEqualTo(204);
        verify(service).updatePassword(eq(2L), any());
    }
}
