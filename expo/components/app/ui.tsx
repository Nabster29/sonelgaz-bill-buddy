import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Children, createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from "react-native-svg";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useI18n } from "@/lib/app/i18n";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps, tempo, useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Icon = Parameters<typeof symbolProps>[0];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const settle = (duration: number) => ({ dampingRatio: 1, duration });

// What a Screen shares with the animated parts inside it: a number that changes each time the screen is opened again
// (so gauges and bars fill again), and a way to hear the screen scroll (so a block can appear once it is in view).
type ScreenMotion = { replay: number; onScroll: (listener: () => void) => () => void };
const ScreenMotionContext = createContext<ScreenMotion>({ replay: 0, onScroll: () => () => {} });

/** A 0 → 1 value that settles on `target`, starting again from zero each time its screen is opened. */
function useFill(target: number, duration = 900) {
  const { replay } = useContext(ScreenMotionContext);
  const reduce = useReduceMotion();
  const value = useSharedValue(0);
  const played = useRef(replay);
  useEffect(() => {
    if (reduce) {
      value.value = target;
      return;
    }
    if (played.current !== replay) {
      played.current = replay;
      value.value = 0;
    }
    value.value = withSpring(target, settle(duration));
  }, [target, replay, reduce, duration, value]);
  return value;
}

/** A number that counts up to its value: from zero when its screen opens, then from where it stands. */
export function CountUp({ value, format, className, style }: { value: number; format: (value: number) => string; className?: string; style?: StyleProp<TextStyle> }) {
  const { replay } = useContext(ScreenMotionContext);
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const current = useRef(reduce ? value : 0);
  const played = useRef(replay);
  useEffect(() => {
    if (reduce) {
      current.current = value;
      setShown(value);
      return;
    }
    if (played.current !== replay) {
      played.current = replay;
      current.current = 0;
    }
    const from = current.current;
    const started = Date.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - started) / 800);
      // Ease out: fast at first, settling on the amount.
      const next = from + (value - from) * (1 - Math.pow(1 - t, 3));
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, replay, reduce]);
  return (
    <RNText accessibilityLabel={format(value)} className={className} style={[{ fontVariant: ["tabular-nums"] }, style]}>
      {format(shown)}
    </RNText>
  );
}

/** Children that appear one after the other, the first time the block scrolls into view. */
export function Stagger({ children }: { children: ReactNode }) {
  const { onScroll } = useContext(ScreenMotionContext);
  const reduce = useReduceMotion();
  const { height } = useWindowDimensions();
  const ref = useRef<ViewInstance>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (shown) return;
    const check = () => ref.current?.measureInWindow((_x, y, _w, h) => (y < height - 72 && y + h > 0 ? setShown(true) : undefined));
    const frame = requestAnimationFrame(check);
    const off = onScroll(check);
    return () => {
      cancelAnimationFrame(frame);
      off();
    };
  }, [shown, height, onScroll]);
  return (
    <View ref={ref} collapsable={false}>
      {Children.toArray(children).map((child, i) => (
        <StaggerItem key={i} index={i} shown={shown || reduce} still={reduce}>
          {child}
        </StaggerItem>
      ))}
    </View>
  );
}

function StaggerItem({ children, index, shown, still }: { children: ReactNode; index: number; shown: boolean; still: boolean }) {
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (shown) progress.value = still ? 1 : withDelay(index * 55, withSpring(1, settle(tempo.card)));
  }, [shown, still, index, progress]);
  const rise = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: (1 - progress.value) * 12 }] }));
  return <Animated.View style={rise}>{children}</Animated.View>;
}

/** The pressed-in look that fades over a surface while a finger is on it. */
function PressedShade({ pressed, radius: corner, solid }: { pressed: { value: number }; radius: number; solid?: boolean }) {
  const c = useThemeColors();
  const shade = useAnimatedStyle(() => ({ opacity: pressed.value }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: corner, boxShadow: solid ? c.shadowInsetSolid : c.shadowInset }, shade]}
    />
  );
}

/** The pale grey-blue ground every soft surface is cut from. */
export function Ground() {
  const c = useThemeColors();
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} />;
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

/**
 * A raised panel: the ground's own color, lifted by a light shadow up-left and a darker one down-right.
 * Under a finger it sinks a little and takes an inner shadow; it is not a button and has no action of its own.
 */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useThemeColors();
  const pressed = useSharedValue(0);
  const sink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.015 }] }));
  return (
    <AnimatedPressable
      accessible={false}
      focusable={false}
      onPressIn={() => {
        pressed.value = withSpring(1, settle(tempo.press));
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, settle(tempo.press));
      }}
      style={[
        {
          borderRadius: radius.hero,
          backgroundColor: c.card,
          boxShadow: c.shadowRaised,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.edge,
          padding: space.inset,
          cursor: "auto",
        },
        style,
        sink,
      ]}
    >
      {children}
      <PressedShade pressed={pressed} radius={radius.hero} />
    </AnimatedPressable>
  );
}

/** A pressed-in hollow, for notices and tracks. */
export function Well({ children, style, className }: { children: ReactNode; style?: StyleProp<ViewStyle>; className?: string }) {
  const c = useThemeColors();
  return (
    <View className={className} style={[{ borderRadius: radius.control, backgroundColor: c.card, boxShadow: c.shadowInset }, style]}>
      {children}
    </View>
  );
}

/** A soft raised rounded square holding one symbol; the symbol alone carries the color. */
export function IconTile({ icon, kind = "elec", size = 44 }: { icon: Icon; kind?: "elec" | "gas" | "plain"; size?: number }) {
  const c = useThemeColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.card,
        boxShadow: c.shadowSmall,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.edge,
      }}
    >
      <SymbolView {...symbolProps(icon)} size={Math.round(size * 0.5)} tintColor={kind === "gas" ? c.gasBright : kind === "plain" ? c.foreground : c.elecBright} />
    </View>
  );
}

/** A pressable that dips under the finger and takes an inner shadow; `ripple` adds a wave spreading from the touch. */
export function Press({
  onPress,
  children,
  className,
  label,
  disabled,
  style,
  fill,
  ripple,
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
  /** For a main, filled button: a wave from the touch point, and a darker inner shadow. */
  ripple?: boolean;
}) {
  const c = useThemeColors();
  const pressed = useSharedValue(0);
  const wave = useSharedValue(1);
  const waveX = useSharedValue(0);
  const waveY = useSharedValue(0);
  const dip = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.04 }] }));
  const spread = useAnimatedStyle(() => ({
    left: waveX.value - WAVE,
    top: waveY.value - WAVE,
    opacity: 1 - wave.value,
    transform: [{ scale: wave.value }],
  }));
  const surface = StyleSheet.flatten(fill);
  const corner = typeof surface?.borderRadius === "number" ? surface.borderRadius : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        pressed.value = withSpring(1, settle(tempo.press));
        if (!ripple) return;
        waveX.value = event.nativeEvent.locationX ?? 0;
        waveY.value = event.nativeEvent.locationY ?? 0;
        wave.value = 0;
        wave.value = withTiming(1, { duration: 520 });
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, settle(tempo.press));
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
          {ripple && corner !== null ? (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: corner, overflow: "hidden" }]}>
              <Animated.View style={[{ position: "absolute", width: WAVE * 2, height: WAVE * 2, borderRadius: WAVE, backgroundColor: c.ripple }, spread]} />
            </View>
          ) : null}
          {corner !== null ? <PressedShade pressed={pressed} radius={corner} solid={ripple} /> : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

// Radius of the ripple at full spread: enough to cover a full-width button from any touch point.
const WAVE = 320;

export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const c = useThemeColors();
  return (
    <Press ripple label={label} onPress={onPress} disabled={disabled} className="min-h-[52px] px-4" fill={{ borderRadius: 26, boxShadow: c.shadowGlow }}>
      <LinearGradient colors={c.gradButton} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
      <RNText className="text-[17px] font-bold text-primary-foreground">{label}</RNText>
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
  icon?: Icon;
  destructive?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Press
      label={label}
      onPress={onPress}
      className="min-h-[48px] flex-row gap-stack px-4"
      style={{ flex: 1 }}
      fill={{ borderRadius: 24, backgroundColor: c.card, boxShadow: c.shadowSmall, borderWidth: StyleSheet.hairlineWidth, borderColor: c.edge }}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={18} tintColor={destructive ? c.destructive : c.primary} /> : null}
      <RNText className={cn("text-[15px] font-bold", destructive ? "text-destructive" : "text-foreground")}>{label}</RNText>
    </Press>
  );
}

/** A choice between a few options: a pressed-in track with the chosen option raised out of it. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: V }[];
  value: V;
  onChange: (value: V) => void;
}) {
  const c = useThemeColors();
  return (
    <View accessibilityRole="tablist" className="flex-row" style={{ borderRadius: 26, padding: 4, backgroundColor: c.card, boxShadow: c.shadowInset }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => {
              if (selected) return;
              tick();
              onChange(o.value);
            }}
            className="flex-1 active:opacity-70"
          >
            <View
              className="min-h-[44px] items-center justify-center px-2"
              style={[
                { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: "transparent" },
                selected ? { backgroundColor: c.card, boxShadow: c.shadowSmall, borderColor: c.edge } : null,
              ]}
            >
              <RNText className={cn("text-center text-[13px] font-bold", selected ? "text-foreground" : "text-muted-foreground")}>{o.label}</RNText>
            </View>
          </Pressable>
        );
      })}
    </View>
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
      <T className="text-[13px] font-semibold text-muted-foreground">{label}</T>
      <Well className="min-h-[48px] flex-row items-center px-3">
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
          className="min-h-[44px] flex-1 text-[17px] font-semibold text-foreground"
          style={{ textAlign: rtl ? "right" : "left", fontVariant: ["tabular-nums"] }}
        />
        {unit ? <RNText className="text-[13px] text-muted-foreground">{unit}</RNText> : null}
      </Well>
    </View>
  );
}

function RoundButton({ label, onPress, children, fill }: { label: string; onPress: () => void; children: ReactNode; fill?: string }) {
  const c = useThemeColors();
  return (
    <Press
      label={label}
      onPress={onPress}
      className="h-[44px] w-[44px]"
      fill={{ borderRadius: 22, backgroundColor: fill ?? c.card, boxShadow: c.shadowSmall, borderWidth: StyleSheet.hairlineWidth, borderColor: fill ? "transparent" : c.edge }}
    >
      {children}
    </Press>
  );
}

/** The top of every tab: the app's mark and the screen's title, then language, profile and emergency. */
export function TopBar({ title }: { title: string }) {
  const c = useThemeColors();
  const { t, lang, toggle } = useI18n();
  return (
    <View className="flex-row items-center gap-stack">
      <IconTile icon="bolt.fill" />
      <T className="flex-1 text-[22px] font-extrabold" style={{ lineHeight: 28, letterSpacing: -0.4 }}>
        {title}
      </T>
      <RoundButton label={t("switchLang")} onPress={toggle}>
        <RNText className="text-[15px] font-bold text-foreground">{lang === "fr" ? "ع" : "FR"}</RNText>
      </RoundButton>
      <RoundButton label={t("profile")} onPress={() => router.push("/profil")}>
        <SymbolView {...symbolProps("person.fill")} size={20} tintColor={c.foreground} />
      </RoundButton>
      <RoundButton label={t("emergency")} onPress={() => router.push("/urgence")}>
        <SymbolView {...symbolProps("phone.fill")} size={20} tintColor={c.destructive} />
      </RoundButton>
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
  const motion = useScreenMotion();
  return (
    <ScreenMotionContext.Provider value={motion.value}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Ground />
      <ScrollView
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        onScroll={motion.scrolled}
        scrollEventThrottle={32}
        contentContainerStyle={[
          readable,
          { paddingHorizontal: space.margin, paddingTop: top, paddingBottom: bottom, gap: space.margin, direction: rtl ? "rtl" : "ltr" },
        ]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
    </ScreenMotionContext.Provider>
  );
}

/** The motion a screen shares with its parts: fills play again each time the screen is opened, and blocks hear it scroll. */
export function useScreenMotion() {
  const [replay, setReplay] = useState(0);
  const first = useRef(true);
  const listeners = useRef(new Set<() => void>());
  useFocusEffect(
    useCallback(() => {
      // The first opening already plays from zero.
      if (first.current) first.current = false;
      else setReplay((n) => n + 1);
    }, []),
  );
  const onScroll = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);
  const scrolled = useCallback(() => listeners.current.forEach((listener) => listener()), []);
  const [value, setValue] = useState<ScreenMotion>({ replay, onScroll });
  useEffect(() => setValue({ replay, onScroll }), [replay, onScroll]);
  return { value, scrolled };
}

/** Shares a screen's motion with parts that sit outside `Screen`, such as a list screen's header. */
export const ScreenMotionProvider = ScreenMotionContext.Provider;

/** One line of the bill: a name, an optional colored dot, and the amount. */
export function Line({ label, value, dot, strong }: { label: string; value: string; dot?: string; strong?: boolean }) {
  return (
    <View className="min-h-[36px] flex-row items-center gap-stack">
      {dot ? <View style={{ width: 10, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
      <T className={cn("flex-1", strong ? "font-bold" : "text-muted-foreground")}>{label}</T>
      <RNText className={cn("text-[15px] font-semibold text-foreground", strong && "font-extrabold")} style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </RNText>
    </View>
  );
}

/** A bar's fill that grows to its level. */
function BarFill({ share, colors }: { share: number; colors: readonly [string, string, ...string[]] }) {
  const level = useFill(Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0)), 700);
  const grow = useAnimatedStyle(() => ({ width: `${level.value * 100}%` }));
  return (
    <Animated.View style={[{ height: 8, borderRadius: 4, overflow: "hidden" }, grow]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
    </Animated.View>
  );
}

/** The three price tiers as one bar: each segment fills, growing to its level, as consumption passes through it. */
export function TierBar({ parts, limits, kind, label }: { parts: number[]; limits: number[]; kind: "elec" | "gas"; label: string }) {
  const c = useThemeColors();
  const colors = kind === "elec" ? c.gradElec : c.gradGas;
  const widths = [limits[0], limits[1] - limits[0], limits[1] - limits[0]];
  return (
    <View accessible accessibilityLabel={label} className="flex-row gap-inline">
      {parts.map((part, i) => (
        <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.track, overflow: "hidden" }}>
          <BarFill share={i === 2 ? Math.min(1, part / widths[2]) : part / widths[i]} colors={colors} />
        </View>
      ))}
    </View>
  );
}

/** A plain progress bar, filled in blue, growing to its level. */
export function GradientBar({ share }: { share: number }) {
  const c = useThemeColors();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.track, overflow: "hidden" }}>
      <BarFill share={share} colors={c.gradElec} />
    </View>
  );
}

/** One arc of the gauge, drawn clockwise from the top, sweeping to its share of the ring. */
function GaugeArc({ share, paint, mid, r, stroke }: { share: number; paint: string; mid: number; r: number; stroke: number }) {
  const round = 2 * Math.PI * r;
  const level = useFill(share);
  const sweep = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - level.value), opacity: level.value > 0.004 ? 1 : 0 }));
  return (
    <AnimatedCircle
      cx={mid}
      cy={mid}
      r={r}
      fill="none"
      stroke={paint}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeDasharray={`${round} ${round}`}
      transform={`rotate(-90 ${mid} ${mid})`}
      animatedProps={sweep}
    />
  );
}

/**
 * The total as a ring: the blue arc is electricity's share of the bill, the orange arc is gas's,
 * and the empty part of the track is the subscription, taxes and duties. Its children sit on a raised disc inside.
 */
export function Gauge({ elec, gas, label, children, size = 240 }: { elec: number; gas: number; label: string; children: ReactNode; size?: number }) {
  const c = useThemeColors();
  const stroke = 14;
  const mid = size / 2;
  const r = (size - stroke) / 2;
  const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);
  const e = clamp(elec);
  const both = clamp(elec + gas);
  const disc = size - stroke * 2 - 16;
  return (
    <View accessible accessibilityLabel={label} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="gaugeElec" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.gradElec[0]} />
            <Stop offset="1" stopColor={c.gradElec[1]} />
          </SvgGradient>
          <SvgGradient id="gaugeGas" x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.gradGas[0]} />
            <Stop offset="1" stopColor={c.gradGas[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={mid} cy={mid} r={r} fill="none" stroke={c.track} strokeWidth={stroke} />
        <GaugeArc share={both} paint="url(#gaugeGas)" mid={mid} r={r} stroke={stroke} />
        <GaugeArc share={e} paint="url(#gaugeElec)" mid={mid} r={r} stroke={stroke} />
      </Svg>
      <View
        style={{
          width: disc,
          height: disc,
          borderRadius: disc / 2,
          backgroundColor: c.card,
          boxShadow: c.shadowRaised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
      </View>
    </View>
  );
}
