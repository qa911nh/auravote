

## Plan: Increase Global Text Size

The simplest and most consistent approach is to increase the base `font-size` on the `html`/`body` element by 1px (from the default 16px to 17px). This will proportionally scale all `rem`-based sizing (which Tailwind uses) across the entire app without touching individual components.

### Changes

**`src/index.css`** — Add a base font-size rule:
```css
@layer base {
  html {
    font-size: 17px;
  }
}
```

This single change bumps all text by ~1pt globally, which is subtle enough to look good on smartphones without breaking layouts. Going to 18px (2pt) risks overflow on tighter layouts.

