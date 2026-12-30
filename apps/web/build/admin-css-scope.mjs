import postcss from 'postcss';

/**
 * Scoped ONLY to admin.css (checked by exact basename):
 *  1. Unwraps cascade layers so admin rules behave like main.css (unlayered).
 *  2. Prefixes Tailwind utility selectors with `.admin-scope.admin-scope` so they
 *     never affect public pages and still override `.admin-scope` base classes.
 *  3. Leaves our explicit `.admin-scope ...` theme tokens / remaps untouched.
 */
export function adminCssScopePlugin() {
  return {
    postcssPlugin: 'admin-css-scope',
    Once(root) {
      const file = (root.source?.input?.file || '').replace(/\\/g, '/');
      if (!file.endsWith('/admin.css')) return;

      root.walkAtRules('layer', (atRule) => {
        if (atRule.nodes) atRule.replaceWith(...atRule.nodes);
        else atRule.remove();
      });

      root.walkRules((rule) => {
        const parent = rule.parent;
        if (parent && parent.type === 'atrule' && String(parent.name).endsWith('keyframes')) return;
        const raw = (rule.selector || '').trim();
        if (!raw) return;
        if (
          raw.startsWith(':root') ||
          raw.startsWith(':host') ||
          raw.startsWith('html') ||
          raw.startsWith('*')
        )
          return;

        const selectors = postcss.list
          .comma(rule.selector)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => (s.includes('.admin-scope') ? s : `.admin-scope.admin-scope ${s}`));
        rule.selector = selectors.join(', ');
      });
    },
  };
}

adminCssScopePlugin.postcss = true;

export default adminCssScopePlugin;
