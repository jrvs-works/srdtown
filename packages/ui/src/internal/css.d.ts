// CSS files are imported as text (`with { type: 'text' }`) and adopted as stylesheets.
declare module '*.css' {
  const text: string
  export default text
}
