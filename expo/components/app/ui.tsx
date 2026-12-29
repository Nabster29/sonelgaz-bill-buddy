import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Children, createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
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
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from "react-native-svg";

import { AD_CLEARANCE, PinnedAdBand } from "@/components/app/AdBand";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { formatAmount } from "@/lib/app/billing";
import { useI18n } from "@/lib/app/i18n";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps, useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { setState } from "@/lib/app/store";
import { radius, space, useAppColorScheme, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Icon = Parameters<typeof symbolProps>[0];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// The owner's motion figures: one curve for everything that fills or enters, and a time for each kind of move.
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
// The browser's own "ease" and "ease-out" curves, as in the owner's prototype.
const CSS_EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const CSS_EASE_OUT = Easing.bezier(0, 0, 0.58, 1);
const RING_MS = 1300;
const COUNT_MS = 1200;
const BAR_MS = 1100;
const PRESS_MS = 120;
const RIPPLE_MS = 600;
const TAB_MS = 400;
const TAB_RISE = 14;
const LINE_MS = 500;
const LINE_SLIDE = 8;
const LINE_FIRST_MS = 50;
const LINE_STEP_MS = 70;
const PRESS_SCALE = 0.05;
// Release: a spring that overshoots a little before it rests.
const RELEASE = { dampingRatio: 0.38, duration: 520 } as const;

// What a Screen shares with the animated parts inside it: a number that changes each time the screen is opened again
// (so gauges and bars fill again), and a way to hear the screen scroll (so a block can appear once it is in view).
type ScreenMotion = { replay: number; onScroll: (listener: () => void) => () => void };
const ScreenMotionContext = createContext<ScreenMotion>({ replay: 0, onScroll: () => () => {} });

/**
 * A 0 → 1 value that runs to `target` on the shared curve. It starts again from zero each time its screen is opened;
 * with `restart`, also each time the target (or `trigger`) changes.
 */
function useFill(target: number, duration: number, restart = false, trigger?: number) {
  const { replay } = useContext(ScreenMotionContext);
  const reduce = useReduceMotion();
  const value = useSharedValue(0);
  const played = useRef(replay);
  useEffect(() => {
    if (reduce) {
      value.value = target;
      return;
    }
    if (restart || played.current !== replay) {
      played.current = replay;
      cancelAnimation(value);
      value.value = 0;
    }
    value.value = withTiming(target, { duration, easing: EASE });
  }, [target, replay, reduce, duration, restart, trigger, value]);
  return value;
}

/** A number that counts up from zero to its value, each time the value changes or its screen is opened. */
export function CountUp({ value, format, className, style }: { value: number; format: (value: number) => string; className?: string; style?: StyleProp<TextStyle> }) {
  const { replay } = useContext(ScreenMotionContext);
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const started = Date.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - started) / COUNT_MS);
      // easeOutCubic: progress = 1 - (1 - t)^3.
      setShown(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    setShown(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, replay, reduce]);
  return (
    <RNText accessibilityLabel={format(value)} className={className} style={[{ fontVariant: ["tabular-nums"] }, style]}>
      {format(shown)}
    </RNText>
  );
}

/** Children that slide in one after the other when the block scrolls into view, again each time its screen is opened. */
export function Stagger({ children }: { children: ReactNode }) {
  const { onScroll, replay } = useContext(ScreenMotionContext);
  const reduce = useReduceMotion();
  const { rtl } = useI18n();
  const { height } = useWindowDimensions();
  const ref = useRef<ViewInstance>(null);
  const [shownAt, setShownAt] = useState<number | null>(null);
  const shown = shownAt === replay;
  useEffect(() => {
    if (shown) return;
    const check = () => ref.current?.measureInWindow((_x, y, _w, h) => (y < height - 72 && y + h > 0 ? setShownAt(replay) : undefined));
    const frame = requestAnimationFrame(check);
    const off = onScroll(check);
    return () => {
      cancelAnimationFrame(frame);
      off();
    };
  }, [shown, replay, height, onScroll]);
  return (
    <View ref={ref} collapsable={false}>
      {Children.toArray(children).map((child, i) => (
        <StaggerItem key={i} index={i} shown={shown || reduce} still={reduce} from={rtl ? LINE_SLIDE : -LINE_SLIDE}>
          {child}
        </StaggerItem>
      ))}
    </View>
  );
}

function StaggerItem({ children, index, shown, still, from }: { children: ReactNode; index: number; shown: boolean; still: boolean; from: number }) {
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) progress.value = 1;
    else if (shown) progress.value = withDelay(LINE_FIRST_MS + index * LINE_STEP_MS, withTiming(1, { duration: LINE_MS, easing: CSS_EASE }));
    else {
      cancelAnimation(progress);
      progress.value = 0;
    }
  }, [shown, still, index, progress]);
  const slide = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateX: (1 - progress.value) * from }] }));
  return <Animated.View style={slide}>{children}</Animated.View>;
}

/** The feel of a touch: sinks in 0.12 s, and springs back on release, even after the quickest tap. */
function usePressFeel() {
  const pressed = useSharedValue(0);
  const since = useRef(0);
  const reduce = useReduceMotion();
  const onPressIn = () => {
    since.current = Date.now();
    pressed.value = withTiming(1, { duration: PRESS_MS, easing: CSS_EASE });
  };
  const onPressOut = () => {
    const left = Math.max(0, PRESS_MS - (Date.now() - since.current));
    const back = reduce ? withTiming(0, { duration: PRESS_MS }) : withSpring(0, RELEASE);
    // A quick tap still sinks all the way before it springs back.
    pressed.value = left > 0 ? withSequence(withTiming(1, { duration: left, easing: CSS_EASE }), back) : back;
  };
  return { pressed, onPressIn, onPressOut };
}

/** A tab's content rising into place each time the tab is opened. */
export function TabEnter({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(reduce ? 1 : 0);
  useFocusEffect(
    useCallback(() => {
      if (reduce) {
        progress.value = 1;
        return;
      }
      progress.value = 0;
      progress.value = withTiming(1, { duration: TAB_MS, easing: EASE });
      return () => {
        cancelAnimation(progress);
        progress.value = 0;
      };
    }, [reduce, progress]),
  );
  const rise = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: (1 - progress.value) * TAB_RISE }] }));
  return <Animated.View style={[{ flex: 1 }, rise]}>{children}</Animated.View>;
}

/** The pressed-in look that fades over a surface while a finger is on it. */
function PressedShade({ pressed, radius: corner, solid }: { pressed: SharedValue<number>; radius: number; solid?: boolean }) {
  const c = useThemeColors();
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, pressed.value)) }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: corner, boxShadow: solid ? c.shadowInsetSolid : c.shadowPressed }, shade]}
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
  const { pressed, onPressIn, onPressOut } = usePressFeel();
  const sink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * PRESS_SCALE }] }));
  return (
    <AnimatedPressable
      accessible={false}
      focusable={false}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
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
export function IconTile({ icon, kind = "elec", size = 44 }: { icon: Icon; kind?: "elec" | "gas" | "water" | "plain"; size?: number }) {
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
      <SymbolView {...symbolProps(icon)} size={Math.round(size * 0.5)} tintColor={kind === "gas" ? c.gasBright : kind === "water" ? c.waterBright : kind === "plain" ? c.foreground : c.elecBright} />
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
  const { pressed, onPressIn, onPressOut } = usePressFeel();
  const wave = useSharedValue(1);
  const waveX = useSharedValue(0);
  const waveY = useSharedValue(0);
  const dip = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * PRESS_SCALE }] }));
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
        onPressIn();
        if (!ripple) return;
        waveX.value = event.nativeEvent.locationX ?? 0;
        waveY.value = event.nativeEvent.locationY ?? 0;
        wave.value = 0;
        wave.value = withTiming(1, { duration: RIPPLE_MS, easing: CSS_EASE_OUT });
      }}
      onPressOut={onPressOut}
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
  placeholder,
  secure,
  maxLength,
  style,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  unit?: string;
  /** "code" and "url" are for keys, model names and addresses: typed as is, and read left to right in both languages. */
  keyboard?: "decimal-pad" | "number-pad" | "default" | "email-address" | "phone-pad" | "code" | "url";
  placeholder?: string;
  secure?: boolean;
  maxLength?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useThemeColors();
  const { rtl } = useI18n();
  const technical = keyboard === "code" || keyboard === "url";
  return (
    <View style={[{ gap: space.inline }, style]}>
      <T className="text-[13px] font-semibold text-muted-foreground">{label}</T>
      <Well className="min-h-[48px] flex-row items-center px-3">
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboard === "code" ? "default" : keyboard}
          secureTextEntry={secure}
          maxLength={maxLength}
          autoCapitalize={keyboard === "default" && !secure ? "words" : "none"}
          autoCorrect={false}
          placeholder={placeholder ?? (keyboard === "decimal-pad" ? "0" : undefined)}
          placeholderTextColor={c.mutedForeground}
          selectionColor={c.primary}
          className="min-h-[44px] flex-1 text-[17px] font-semibold text-foreground"
          style={{ textAlign: rtl && !technical ? "right" : "left", writingDirection: technical ? "ltr" : undefined, fontVariant: ["tabular-nums"] }}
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

/**
 * One tap between light and dark from any screen: a moon while the app is light, a sun while it is dark.
 * It saves an explicit choice on the phone, the same one as the three-way control in Profil.
 */
export function ThemeToggle({ plain }: { plain?: boolean }) {
  const c = useThemeColors();
  const { t } = useI18n();
  const dark = useAppColorScheme() === "dark";
  const label = t(dark ? "toLight" : "toDark");
  const flip = () => {
    tick();
    setState({ appearance: dark ? "light" : "dark" });
  };
  const icon = <SymbolView {...symbolProps(dark ? "sun.max" : "moon")} size={20} tintColor={c.foreground} />;
  if (plain)
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={flip} className="h-[44px] w-[44px] items-center justify-center active:opacity-60">
        {icon}
      </Pressable>
    );
  return (
    <RoundButton label={label} onPress={flip}>
      {icon}
    </RoundButton>
  );
}

/** The top of every tab: the app's mark and the screen's title, then language, profile and emergency. */
export function TopBar({ title }: { title: string }) {
  const c = useThemeColors();
  const { t, lang, toggle } = useI18n();
  return (
    <View className="flex-row items-center gap-[6px]">
      <IconTile icon="bolt.fill" size={36} />
      <T className="flex-1 text-[20px] font-extrabold" style={{ lineHeight: 26, letterSpacing: -0.4 }}>
        {title}
      </T>
      <RoundButton label={t("switchLang")} onPress={toggle}>
        <RNText className="text-[15px] font-bold text-foreground">{lang === "fr" ? "ع" : "FR"}</RNText>
      </RoundButton>
      <ThemeToggle />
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
  // The advertising band is pinned over the bottom of every screen: content ends above it.
  const bottom = tab ? (Platform.OS === "web" ? clearance : space.group + clearance) : insets.bottom + space.group + AD_CLEARANCE;
  const motion = useScreenMotion();
  // Tabs rise into place when opened; pushed screens keep the system's own transition.
  const Enter = tab ? TabEnter : Fragment;
  return (
    <ScreenMotionContext.Provider value={motion.value}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Ground />
      <Enter>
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
      </Enter>
      {tab ? null : <PinnedAdBand backed />}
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
export function Line({ label, value, dot, strong, small }: { label: string; value: string; dot?: string; strong?: boolean; small?: boolean }) {
  return (
    <View className="min-h-[36px] flex-row items-center gap-stack">
      {dot ? <View style={{ width: 10, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
      <T className={cn("flex-1", strong ? "font-bold" : "text-muted-foreground", small && "text-[13px]")}>{label}</T>
      <RNText className={cn("text-[15px] font-semibold text-foreground", strong && "font-extrabold", small && "text-[13px] text-muted-foreground")} style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </RNText>
    </View>
  );
}

/** A bar's fill that grows to its level. */
function BarFill({ share, colors }: { share: number; colors: readonly [string, string, ...string[]] }) {
  const level = useFill(Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0)), BAR_MS);
  const grow = useAnimatedStyle(() => ({ width: `${level.value * 100}%` }));
  return (
    <Animated.View style={[{ height: 8, borderRadius: 4, overflow: "hidden" }, grow]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
    </Animated.View>
  );
}

/** The price tiers as one bar: each segment fills, growing to its level, as consumption passes through it. */
export function TierBar({ parts, limits, kind, label }: { parts: number[]; limits: number[]; kind: "elec" | "gas" | "water"; label: string }) {
  const c = useThemeColors();
  const colors = kind === "elec" ? c.gradElec : kind === "gas" ? c.gradGas : c.gradWater;
  // A tier with no upper limit is drawn as wide as the one before it.
  const widths = parts.map((_, i) => (i === 0 ? limits[0] : limits[Math.min(i, limits.length - 1)] - limits[Math.min(i, limits.length - 1) - 1]));
  return (
    <View accessible accessibilityLabel={label} className="flex-row gap-inline">
      {parts.map((part, i) => (
        <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.track, overflow: "hidden" }}>
          <BarFill share={Math.min(1, part / widths[i])} colors={colors} />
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
function GaugeArc({ share, paint, mid, r, stroke, amount }: { share: number; paint: string; mid: number; r: number; stroke: number; amount?: number }) {
  const round = 2 * Math.PI * r;
  // Empties and fills again on every new result, in step with the amount counting up.
  const level = useFill(share, RING_MS, true, amount);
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
export function Gauge({ elec, gas, water, amount, label, children, size = 240 }: { elec: number; gas: number; /** Water bill: the first share is drawn in cyan (drinking water), the second in pale cyan (sanitation). */ water?: boolean; /** The figure shown inside: the ring fills again whenever it changes. */ amount?: number; label: string; children: ReactNode; size?: number }) {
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
          <SvgGradient id="gaugeWater" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.gradWater[0]} />
            <Stop offset="1" stopColor={c.gradWater[1]} />
          </SvgGradient>
          <SvgGradient id="gaugeWaterSoft" x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.gradWaterSoft[0]} />
            <Stop offset="1" stopColor={c.gradWaterSoft[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={mid} cy={mid} r={r} fill="none" stroke={c.track} strokeWidth={stroke} />
        <GaugeArc share={both} paint={water ? "url(#gaugeWaterSoft)" : "url(#gaugeGas)"} mid={mid} r={r} stroke={stroke} amount={amount} />
        <GaugeArc share={e} paint={water ? "url(#gaugeWater)" : "url(#gaugeElec)"} mid={mid} r={r} stroke={stroke} amount={amount} />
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

/** A large amount with its currency: « 3 000,92 DA » in French, the « دج » before the figure's left side in Arabic, as Arabic reads it. */
export function BigAmount({ value }: { value: number }) {
  const c = useThemeColors();
  const { t, rtl } = useI18n();
  const number = (unit?: string) => (
    <RollingNumber
      value={value}
      format={(v) => formatAmount(v)}
      size={40}
      weight="heavy"
      unit={unit}
      color={c.foreground}
      accessibilityLabel={`${formatAmount(value)} ${t("da")}`}
    />
  );
  if (!rtl) return <View style={{ flexDirection: "row", direction: "ltr" }}>{number(t("da"))}</View>;
  return (
    <View style={{ flexDirection: "row", direction: "ltr", alignItems: "baseline", justifyContent: "flex-end", gap: 4 }}>
      <RNText className="text-[18px] font-medium text-muted-foreground">{t("da")}</RNText>
      {number()}
    </View>
  );
}
