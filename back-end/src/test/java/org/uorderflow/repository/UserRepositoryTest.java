package org.uorderflow.repository;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;
import org.uorderflow.dto.user.UserRegisterDTO;
import org.uorderflow.enums.user.UserRole;
import org.uorderflow.model.User;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class UserRepositoryTest {
    @Autowired EntityManager entityManager;
    @Autowired UserRepository repository;

    @Test void searchesByNameCaseInsensitivelyAndPagesResults() {
        persist("Thiago", "thiago@test.com", UserRole.ADMIN);
        persist("Thiago Silva", "silva@test.com", UserRole.WAITER);
        persist("Maria", "maria@test.com", UserRole.COOK);
        entityManager.flush();

        var page = repository.findAllPagedByName("thiago", PageRequest.of(0, 1));
        assertThat(page.getTotalElements()).isEqualTo(2);
        assertThat(page.getContent()).hasSize(1);
    }

    @Test void excludesRequestedRoleAndFindsEmailAndDuplicateEmail() {
        User admin = persist("Admin", "admin@test.com", UserRole.ADMIN);
        persist("Waiter", "waiter@test.com", UserRole.WAITER);
        entityManager.flush();

        assertThat(repository.findAllPagedExcludingRole(UserRole.ADMIN, PageRequest.of(0, 10)).getContent())
                .extracting(User::getRole).containsExactly(UserRole.WAITER);
        assertThat(repository.findByEmail("admin@test.com").getUsername()).isEqualTo("admin@test.com");
        assertThat(repository.existsByEmail("admin@test.com")).isTrue();
        assertThat(repository.existsByEmailAndIdNot("admin@test.com", admin.getId())).isFalse();
        assertThat(repository.existsByEmailAndIdNot("admin@test.com", 999L)).isTrue();
    }

    private User persist(String name, String email, UserRole role) {
        User user = new User(new UserRegisterDTO(name, email, "secret1", role), "secret1");
        entityManager.persist(user);
        return user;
    }
}
