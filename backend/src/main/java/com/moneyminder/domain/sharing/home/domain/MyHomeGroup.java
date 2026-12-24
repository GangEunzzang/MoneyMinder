package com.moneyminder.domain.sharing.home.domain;

public record MyHomeGroup(
        Long groupId,
        String name,
        int memberCount,
        String myRole
) {

}
