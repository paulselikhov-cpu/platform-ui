# Menu conventions

Menus share design tokens and UI primitives, not a common base class. Keep
feature-specific state and behavior in each menu component.

## Styling

- Use theme variables such as `var(--color-text-primary)`,
  `var(--spacing-md)`, and `var(--radius-md)`; don't hard-code colors,
  typography, or spacing.
- Reuse the Sass mixins in `app/tokens/mixins.scss` for shared surfaces, such
  as `surface-panel` and `popover-panel`.
- Preserve each menu's interaction model: popovers, modal content, and
  navigable settings pages do not need identical layouts.

## Components and interaction

- Prefer `DefaultButton`, `DefaultList`, `DefaultListItem`, and `DefaultCard`
  when their behavior and presentation fit; use `DefaultSelect` for category
  filters that may grow and reserve `DefaultTabsSet` for small, fixed sets of
  views.
- Keep bespoke markup for menu-specific content, but use the shared
  components for common controls instead of styling native buttons from
  scratch.
- Use semantic interactive elements, visible focus states, and the shared
  loading, empty, and error patterns where applicable.
- Add a shared component or mixin only when multiple menus have the same
  structure or behavior; don't introduce a base class just to enforce visual
  similarity.
