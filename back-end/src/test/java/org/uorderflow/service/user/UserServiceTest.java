package org.uorderflow.service.user;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.uorderflow.dto.user.UserPasswordUpdateDTO;
import org.uorderflow.dto.user.UserRegisterDTO;
import org.uorderflow.dto.user.UserUpdateDTO;
import org.uorderflow.enums.user.UserRole;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {
    @Mock UserRepository userRepository;
    @Mock UserValidation userValidation;
    @Mock PasswordEncoder passwordEncoder;

    @Test void userServiceEnforcesListingAuthorizationAndUpdatesPassword() {
        var service = new UserService(userRepository, userValidation, passwordEncoder);
        assertThatThrownBy(() -> service.findAll(null, null, PageRequest.of(0, 10), false))
                .isInstanceOf(AccessDeniedException.class);

        User user = new User(new UserRegisterDTO("Sam", "sam@test.com", "secret1", UserRole.WAITER), "old");
        when(userValidation.validateUser(6L)).thenReturn(user);
        when(passwordEncoder.encode("newpass")).thenReturn("encoded");
        service.updatePassword(6L, new UserPasswordUpdateDTO("newpass"));
        assertThat(user.getPassword()).isEqualTo("encoded");
        service.delete(6L);
        assertThat(user.getIsDeleted()).isTrue();
    }

    @Test void userUpdateRejectsDuplicateEmailAndAllowsAnUnusedEmail() {
        var service = new UserService(userRepository, userValidation, passwordEncoder);
        User user = new User(6L, "Sam", "sam@test.com", "encoded", UserRole.WAITER, false);
        when(userValidation.validateUser(6L)).thenReturn(user);
        when(userRepository.existsByEmailAndIdNot("other@test.com", 6L)).thenReturn(true, false);
        assertThatThrownBy(() -> service.update(6L, new UserUpdateDTO(null, "other@test.com", null)))
                .isInstanceOf(BusinessRuleException.class);
        assertThat(service.update(6L, new UserUpdateDTO("Samuel", "other@test.com", UserRole.ADMIN)).email())
                .isEqualTo("other@test.com");
    }

    @Test void userListingUsesAdminAndRoleExclusionBranches() {
        var service = new UserService(userRepository, userValidation, passwordEncoder);
        var pageable = PageRequest.of(0, 10);
        when(userRepository.findAll(pageable)).thenReturn(Page.empty());
        when(userRepository.findAllPagedExcludingRole(UserRole.COOK, pageable)).thenReturn(Page.empty());

        assertThat(service.findAll(null, null, pageable, true)).isEmpty();
        assertThat(service.findAll(null, UserRole.COOK, pageable, false)).isEmpty();
        verify(userRepository).findAll(pageable);
        verify(userRepository).findAllPagedExcludingRole(UserRole.COOK, pageable);
    }

    @Test void userFindByIdAllowsSelfAndAdminButRejectsOtherUsers() {
        var service = new UserService(userRepository, userValidation, passwordEncoder);
        User target = new User(6L, "Sam", "sam@test.com", "encoded", UserRole.WAITER, false);
        User self = new User(6L, "Sam", "sam@test.com", "encoded", UserRole.WAITER, false);
        User admin = new User(1L, "Admin", "admin@test.com", "encoded", UserRole.ADMIN, false);
        User other = new User(7L, "Other", "other@test.com", "encoded", UserRole.WAITER, false);
        when(userValidation.validateUser(6L)).thenReturn(target);

        assertThat(service.findById(6L, self).id()).isEqualTo(6L);
        assertThat(service.findById(6L, admin).email()).isEqualTo("sam@test.com");
        assertThatThrownBy(() -> service.findById(6L, other)).isInstanceOf(AccessDeniedException.class);
        verify(userValidation, times(2)).validateUser(6L);
    }

    @Test void userNameSearchUsesRepositoryWhenNoRoleIsExcluded() {
        var service = new UserService(userRepository, userValidation, passwordEncoder);
        var pageable = PageRequest.of(0, 10);
        when(userRepository.findAllPagedByName("Sam", pageable)).thenReturn(Page.empty());
        assertThat(service.findAll("Sam", null, pageable, true)).isEmpty();
        verify(userRepository).findAllPagedByName("Sam", pageable);
    }
}
