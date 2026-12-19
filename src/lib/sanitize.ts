import sanitizeHtml from "sanitize-html";

/** HTML da mini página de venda: formatação, imagens e links. Sem scripts, estilos inline perigosos ou iframes. */
export function cleanSalesHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "h1", "h2", "h3", "h4", "p", "br", "hr", "strong", "b", "em", "i", "u", "s",
      "ul", "ol", "li", "blockquote", "a", "img", "span", "div", "figure", "figcaption",
      "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      "*": ["class", "style"],
    },
    allowedStyles: {
      "*": {
        color: [/^#[0-9a-f]{3,8}$/i, /^rgb/i, /^[a-z]+$/i],
        "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgb/i, /^[a-z]+$/i],
        "text-align": [/^(left|right|center|justify)$/],
        "font-weight": [/^(bold|normal|\d{3})$/],
        "font-size": [/^\d+(px|em|rem|%)$/],
        margin: [/^[\d\s.]+(px|em|rem|%)?[\d\s.pxemr%]*$/],
        padding: [/^[\d\s.]+(px|em|rem|%)?[\d\s.pxemr%]*$/],
        "border-radius": [/^\d+(px|%)$/],
        "max-width": [/^\d+(px|%)$/],
      },
    },
    allowedSchemes: ["https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }),
      img: sanitizeHtml.simpleTransform("img", { loading: "lazy" }),
    },
  });
}
