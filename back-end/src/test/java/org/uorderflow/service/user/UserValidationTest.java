package org.uorderflow.service.user;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.model.*; import org.uorderflow.repository.*;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserValidationTest {
    @Mock UserRepository userRepository;

    @Test void userValidationReturnsUserAndReportsMissingIds() {
        UserValidation validation = new UserValidation(userRepository);
        when(userRepository.findById(1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> validation.validateUser(1L)).isInstanceOf(EntityNotFoundException.class)
                .hasMessage("User not found with id 1.");
    }

    @Test void returnsFoundUser() {
        User user=mock(User.class);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        assertThat(new UserValidation(userRepository).validateUser(1L)).isSameAs(user);
    }
}
