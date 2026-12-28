import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useI18n } from "@/lib/app/i18n";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps, tempo } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** The deep teal ground with two soft glows, yellow for electricity and blue for gas, that the glass picks up. */
export function Ground() {
  const c = useThemeColors();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[c.groundTop, c.background, c.groundBottom]} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="teal" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.primary} stopOpacity={0.34} />
            <Stop offset="1" stopColor={c.primary} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="elec" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.elec} stopOpacity={0.16} />
            <Stop offset="1" stopColor={c.elec} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="gas" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.gas} stopOpacity={0.2} />
            <Stop offset="1" stopColor={c.gas} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="18%" cy="14%" r="230" fill="url(#teal)" />
        <Circle cx="96%" cy="34%" r="190" fill="url(#elec)" />
        <Circle cx="8%" cy="78%" r="220" fill="url(#gas)" />
      </Svg>
    </View>
  );
}

/** Text that follows the chosen language's reading direction. */
export function T({ className, style, center, ...props }: TextProps & { center?: boolean }) {
  const { rtl } = useI18n();
  return (
    <RNText
      className={cn("text-[15px] text-foreground", className)}
      style={[{ textAlign: center ? "center" : rtl ? "right" : "left", writingDirection: rtl ? "rtl" : "ltr" }, style]}
      {...props}
    />
  );
}

/** A frosted panel: translucent fill, a thin bright edge and the ground blurred behind it. */
export function Glass({ children, style, strong }: { children: ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean }) {
  const c = useThemeColors();
  const web = Platform.OS === "web" ? ({ backdropFilter: "blur(22px) saturate(1.5)" } as ViewStyle) : null;
  return (
    <View
      style={[
        {
          borderRadius: radius.card,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.glassBorder,
          backgroundColor: strong ? c.glassStrong : c.glass,
          overflow: "hidden",
        },
        web,
        style,
      ]}
    >
      {Platform.OS === "ios" ? <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} /> : null}
      <View style={{ padding: space.inset }}>{children}</View>
    </View>
  );
}

/** A pressable that dips slightly under the finger. */
export function Press({
  onPress,
  children,
  className,
  label,
  disabled,
  style,
  fill,
}: {
  onPress: () => void;
  children: ReactNode;
  className?: string;
  label: string;
  disabled?: boolean;
  /** Layout of the pressable in its parent, such as `flex: 1`. */
  style?: StyleProp<ViewStyle>;
  /** Background and radius of the visible surface. */
  fill?: StyleProp<ViewStyle>;
}) {
  const scale = useSharedValue(1);
  const dip = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={() => {
        scale.value = withSpring(0.96, { dampingRatio: 1, duration: tempo.press });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { dampingRatio: 1, duration: tempo.press });
      }}
      onPress={() => {
        tick();
        onPress();
      }}
      style={style}
    >
      <Animated.View style={dip}>
        <View className={cn("min-h-[44px] items-center justify-center", disabled && "opacity-50", className)} style={fill}>
          {children}
        </View>
      </Animated.View>
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Press label={label} onPress={onPress} disabled={disabled} className="min-h-[52px] rounded-control bg-primary px-4">
      <RNText className="text-[17px] font-semibold text-primary-foreground">{label}</RNText>
    </Press>
  );
}

export function QuietButton({
  label,
  onPress,
  icon,
  destructive,
}: {
  label: string;
  onPress: () => void;
  icon?: Parameters<typeof symbolProps>[0];
  destructive?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Press
      label={label}
      onPress={onPress}
      className={cn("flex-row gap-stack rounded-control px-4", destructive ? "bg-destructive/15" : "bg-primary/15")}
      style={{ flex: 1 }}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={18} tintColor={destructive ? c.destructive : c.primary} /> : null}
      <RNText className={cn("text-[15px] font-semibold", destructive ? "text-destructive" : "text-primary")}>{label}</RNText>
    </Press>
  );
}

/** A labelled number field that accepts a comma or a dot. */
export function Field({
  label,
  value,
  onChangeText,
  unit,
  keyboard = "decimal-pad",
  secure,
  maxLength,
  style,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  unit?: string;
  keyboard?: "decimal-pad" | "number-pad" | "default" | "email-address" | "phone-pad";
  secure?: boolean;
  maxLength?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useThemeColors();
  const { rtl } = useI18n();
  return (
    <View style={[{ gap: space.inline }, style]}>
      <T className="text-[13px] text-muted-foreground">{label}</T>
      <View className="min-h-[48px] flex-row items-center rounded-control bg-input px-3" style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: c.glassBorder }}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboard}
          secureTextEntry={secure}
          maxLength={maxLength}
          autoCapitalize={keyboard === "default" && !secure ? "words" : "none"}
          autoCorrect={false}
          placeholder={keyboard === "decimal-pad" ? "0" : undefined}
          placeholderTextColor={c.mutedForeground}
          selectionColor={c.primary}
          className="min-h-[44px] flex-1 text-[17px] text-foreground"
          style={{ textAlign: rtl ? "right" : "left", fontVariant: ["tabular-nums"] }}
        />
        {unit ? <RNText className="text-[13px] text-muted-foreground">{unit}</RNText> : null}
      </View>
    </View>
  );
}

function IconButton({ icon, label, onPress, tint, fill }: { icon: Parameters<typeof symbolProps>[0]; label: string; onPress: () => void; tint: string; fill: string }) {
  return (
    <Press label={label} onPress={onPress} className="h-[44px] w-[44px]" fill={{ borderRadius: 22, backgroundColor: fill }}>
      <SymbolView {...symbolProps(icon)} size={20} tintColor={tint} />
    </Press>
  );
}

/** The top of every tab: the screen's title, then language, profile and emergency. */
export function TopBar({ title }: { title: string }) {
  const c = useThemeColors();
  const { t, lang, toggle } = useI18n();
  return (
    <View className="flex-row items-center gap-stack">
      <SymbolView {...symbolProps("bolt.fill")} size={26} tintColor={c.elec} />
      <T className="flex-1 text-[28px] font-bold" style={{ lineHeight: 34 }} numberOfLines={1}>
        {title}
      </T>
      <Press label={t("switchLang")} onPress={toggle} className="h-[44px] w-[44px]" fill={{ borderRadius: 22, backgroundColor: c.glassStrong }}>
        <RNText className="text-[15px] font-semibold text-foreground">{lang === "fr" ? "ع" : "FR"}</RNText>
      </Press>
      <IconButton icon="person.fill" label={t("profile")} onPress={() => router.push("/profil")} tint={c.foreground} fill={c.glassStrong} />
      <IconButton icon="phone.fill" label={t("emergency")} onPress={() => router.push("/urgence")} tint={c.destructiveForeground} fill={c.destructive} />
    </View>
  );
}

/** A scrolling screen on the ground, padded for the status bar and the tab bar, mirrored in Arabic. */
export function Screen({ children, tab = true }: { children: ReactNode; tab?: boolean }) {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { rtl } = useI18n();
  // iOS insets a tab's scroll view itself; Android and the web preview need the status bar added.
  const top = tab && Platform.OS !== "ios" ? insets.top + space.item : space.item;
  const bottom = tab ? (Platform.OS === "web" ? clearance : space.group) : insets.bottom + space.group;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Ground />
      <ScrollView
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          readable,
          { paddingHorizontal: space.margin, paddingTop: top, paddingBottom: bottom, gap: space.inset, direction: rtl ? "rtl" : "ltr" },
        ]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** One line of the bill: a name, an optional colored dot, and the amount. */
export function Line({ label, value, dot, strong }: { label: string; value: string; dot?: string; strong?: boolean }) {
  return (
    <View className="min-h-[32px] flex-row items-center gap-stack">
      {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
      <T className={cn("flex-1", strong ? "font-semibold" : "text-muted-foreground")}>{label}</T>
      <RNText className={cn("text-[15px] text-foreground", strong && "font-semibold")} style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </RNText>
    </View>
  );
}

/** The three price tiers as one bar: each segment fills as consumption passes through it. */
export function TierBar({ parts, limits, color, label }: { parts: number[]; limits: number[]; color: string; label: string }) {
  const c = useThemeColors();
  const widths = [limits[0], limits[1] - limits[0], limits[1] - limits[0]];
  return (
    <View accessible accessibilityLabel={label} className="flex-row gap-inline">
      {parts.map((part, i) => {
        const share = i === 2 ? Math.min(1, part / widths[2]) : part / widths[i];
        return (
          <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.glassStrong, overflow: "hidden" }}>
            <View style={{ width: `${Math.round(share * 100)}%`, height: 8, borderRadius: 4, backgroundColor: color, opacity: 0.55 + i * 0.2 }} />
          </View>
        );
      })}
    </View>
  );
}
