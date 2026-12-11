(() => {
  const preference = localStorage.getItem('web-doc-theme')
  document.documentElement.dataset.theme = preference === 'dark' ? 'dark' : 'light'
})()
