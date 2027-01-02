// Atlaskit ships selectors such as `div:after ::selection`. Nothing can match
// them, and Turbopack rejects the whole stylesheet because of them.
const unmatchable = /:(?:after|before) ?::(?:-moz-)?selection$/;
const rule = /([^{}]*:(?:after|before) ?::(?:-moz-)?selection[^{}]*)(\{[^{}]*\})/g;

module.exports = function removeUnmatchableSelectors(source) {
  return source.replace(rule, (_, selectors, body) => {
    const kept = selectors.split(",").filter((selector) => !unmatchable.test(selector.trim()));
    return kept.length ? kept.join(",") + body : "";
  });
};
