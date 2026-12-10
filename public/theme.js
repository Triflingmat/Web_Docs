(() => {
  const preference = localStorage.getItem('web-doc-theme')
  document.documentElement.dataset.theme = preference === 'light' || preference === 'dark'
    ? preference
    : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
})()
