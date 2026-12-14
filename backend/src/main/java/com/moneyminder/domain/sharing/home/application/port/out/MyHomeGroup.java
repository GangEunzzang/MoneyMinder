package com.moneyminder.domain.sharing.home.application.port.out;

public record MyHomeGroup(
        Long groupId,
        String name,
        int memberCount,
        String myRole
) {

}
