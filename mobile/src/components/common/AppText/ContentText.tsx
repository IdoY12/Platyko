import { StyleSheet } from "react-native";
import { palette, radii, syntax, type TypographyVariant } from "@/theme/tokens";
import { AppText } from "./AppText";

type Props = {
  children: string;
  variant?: TypographyVariant;
  color?: string;
};

const HEBREW_CHARACTERS = /\p{Script=Hebrew}/u;

/**
 * Question-bank text arrives in the interface language when it has a translation and in English
 * otherwise (SPEC 9.10): a translation follows the interface direction, English reads left to right.
 */
export function contentAlign(text: string): "start" | "ltr" {
  return HEBREW_CHARACTERS.test(text) ? "start" : "ltr";
}

/**
 * Text written in the question bank: prompts, explanations, feedback and hints, aligned by its own
 * language. Every `code` span is set in the code face so it stands out and keeps its punctuation in
 * place (SPEC 9.10).
 */
export function ContentText({ children, variant = "body", color = palette.text.primary }: Props) {
  const parts = children.split(/(`[^`]+`)/g).filter((part) => part !== "");
  return (
    <AppText variant={variant} color={color} align={contentAlign(children)}>
      {parts.map((part, index) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <AppText key={index} variant="code" color={syntax.functionName} style={styles.inlineCode}>
            {part.slice(1, -1)}
          </AppText>
        ) : (
          part
        ),
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  inlineCode: { fontSize: 15, backgroundColor: palette.bg.code, borderRadius: radii.chip },
});
