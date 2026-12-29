import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { useEffect, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AD_CLEARANCE, AD_GAP, AdBand } from "@/components/app/AdBand";
import { useReduceMotion } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";

import type { TabAction } from "./tab-action-shared";

const BAR_HEIGHT = 70;
const BAR_GAP = 16;

/** Bottom space a tab screen's scroll content needs to clear the floating tab bar in Quick view. */
export function useTabBarClearance(): number {
  // The advertising band stands on the bar, so content clears both.
  return BAR_HEIGHT + BAR_GAP * 2 + AD_CLEARANCE + useSafeAreaInsets().bottom;
}

/** The icon of the tab that was just chosen bounces up to size. */
function Bounce({ active, children }: { active: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!active || reduce) return;
    // Starts small and overshoots its size before it rests: the curve itself carries the bounce.
    scale.value = 0.8;
    scale.value = withTiming(1, { duration: 400, easing: Easing.bezier(0.3, 1.4, 0.5, 1) });
  }, [active, reduce, scale]);
  // Fades in over the first part of the pop: fully visible once it reaches its size.
  const bounce = useAnimatedStyle(() => ({ opacity: Math.min(1, (scale.value - 0.8) / 0.2), transform: [{ scale: scale.value }] }));
  return <Animated.View style={bounce}>{children}</Animated.View>;
}

/**
 * Quick view's stand-in for the iOS 26 tab bar: a floating capsule over the content, the selected tab on a soft pill.
 *
 * Pass it to the web layout's `Tabs` as `tabBar={(props) => <FloatingTabBar {...props} action={tabAction} />}`; `action`
 * draws the app's main create action as a circle beside the bar, as iOS 26 does.
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  action,
}: BottomTabBarProps & { action?: TabAction }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  useToastClearance(BAR_HEIGHT + BAR_GAP + AD_CLEARANCE);
  // Soft neumorphic capsule: the ground's own color, lifted by a light and a dark shadow.
  const glass = {
    backgroundColor: colors.card,
    borderWidth: 0.5,
    borderColor: colors.edge,
    boxShadow: colors.shadowRaised,
  };
  const routes = state.routes.filter((r) => {
    const o = descriptors[r.key].options as {
      href?: string | null;
      tabBarItemStyle?: { display?: string };
    };
    return o.href !== null && o.tabBarItemStyle?.display !== "none";
  });
  return (
    <>
      {/* The scroll edge under the bar: content fades into the ground, so a row never reads through the capsule. */}
      <View
        pointerEvents="none"
        style={
          {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: BAR_HEIGHT + BAR_GAP * 2 + AD_CLEARANCE + insets.bottom + 28,
            backgroundImage: `linear-gradient(to bottom, transparent, ${colors.background} 62%)`,
          } as object
        }
      />
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: BAR_GAP + insets.bottom,
          alignItems: "center",
          paddingHorizontal: 20,
          gap: AD_GAP,
        }}
      >
        <AdBand />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            maxWidth: "100%",
          }}
        >
          <View
            accessibilityRole="tablist"
            style={[
              glass,
              {
                flexDirection: "row",
                height: BAR_HEIGHT,
                padding: 4,
                gap: 2,
                flexShrink: 1,
                borderRadius: BAR_HEIGHT / 2,
              },
            ]}
          >
            {routes.map((route) => {
              const { options } = descriptors[route.key];
              const focused = state.routes[state.index]?.key === route.key;
              const tint = focused
                ? (options.tabBarActiveTintColor ?? colors.primary)
                : colors.mutedForeground;
              const label =
                typeof options.tabBarLabel === "string"
                  ? options.tabBarLabel
                  : (options.title ?? route.name);
              const badge = options.tabBarBadge;
              const onPress = () => {
                const event = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              };
              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                  onPress={onPress}
                  style={{
                    // Five tabs fit a phone's width only with narrower items.
                    minWidth: routes.length > 5 ? 52 : routes.length > 4 ? 64 : 76,
                    flexShrink: 1,
                    minHeight: 44,
                    paddingHorizontal: routes.length > 4 ? 2 : 14,
                    borderRadius: (BAR_HEIGHT - 8) / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 2,
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {focused ? (
                      // The selected tab's icon sits in a pressed-in hollow; only the icon and label take the accent.
                      <View
                        style={
                          {
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            borderRadius: 13,
                            boxShadow: colors.shadowInset,
                          } as object
                        }
                      />
                    ) : null}
                    <Bounce active={focused}>{options.tabBarIcon?.({ focused, color: tint, size: 22 })}</Bounce>
                    {badge != null ? (
                      <View
                        style={{
                          position: "absolute",
                          top: -4,
                          right: -10,
                          minWidth: 18,
                          height: 18,
                          borderRadius: 9,
                          paddingHorizontal: 5,
                          backgroundColor: colors.destructive,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={{
                            color: colors.destructiveForeground,
                            fontSize: 11,
                            fontWeight: "600",
                          }}
                        >
                          {String(badge)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: routes.length > 5 ? 10 : 11, fontWeight: "700", color: tint }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.title}
              onPress={() => router.push(action.href)}
              style={[
                glass,
                {
                  width: BAR_HEIGHT,
                  height: BAR_HEIGHT,
                  borderRadius: BAR_HEIGHT / 2,
                  alignItems: "center",
                  justifyContent: "center",
                },
              ]}
            >
              <SymbolView
                name={{ web: action.web } as never}
                tintColor={colors.primary}
                size={26}
              />
            </Pressable>
          ) : null}
        </View>
      </View>
    </>
  );
}
