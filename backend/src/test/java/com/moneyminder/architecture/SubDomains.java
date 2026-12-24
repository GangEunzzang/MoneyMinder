package com.moneyminder.architecture;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

final class SubDomains {

    static final String ROOT = "com.moneyminder.domain.";
    private static final String MONITORING = "com.moneyminder.monitoring.";

    private static final Set<String> CONTEXTS = Set.of("account", "invest", "ledger", "mission", "platform", "sharing");
    private static final Set<String> LAYERS = Set.of("domain", "application", "adapter");

    private SubDomains() {
    }

    static String[] layer(String... suffixes) {
        List<String> patterns = new ArrayList<>();

        for (String suffix : suffixes) {
            patterns.add(ROOT + "*." + suffix);
            patterns.add(MONITORING + suffix);
            for (String context : CONTEXTS) {
                patterns.add(ROOT + context + ".*." + suffix);
            }
        }

        return patterns.toArray(String[]::new);
    }

    static String of(String packageName) {
        if (!packageName.startsWith(ROOT)) {
            return null;
        }

        String[] segments = packageName.substring(ROOT.length()).split("\\.");

        if (!CONTEXTS.contains(segments[0])) {
            return segments[0];
        }

        return segments.length < 2 ? null : segments[0] + "." + segments[1];
    }

    /** 하위 도메인 바로 아래 첫 칸. 없으면 빈 글자다. */
    static String layerOf(String packageName) {
        String rest = packageName.substring((ROOT + of(packageName)).length());

        return rest.isEmpty() ? "" : rest.substring(1).split("\\.")[0];
    }

    static boolean isLayerName(String segment) {
        return LAYERS.contains(segment);
    }
}
