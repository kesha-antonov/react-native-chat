import React from 'react'
import Footer from '@theme-original/Footer'
import Sponsors from '@site/src/components/Sponsors'
// The cryptoc block is hidden for now. Uncomment this import and the line in the footer to bring it back.
// import SupportMyWork from '@site/src/components/SupportMyWork'

// Wraps the stock footer so the app block appears on every docs page without
// repeating it in each page's markdown.
export default function FooterWrapper(props) {
  return (
    <>
      {/* <SupportMyWork /> */}
      <Sponsors />
      <Footer {...props} />
    </>
  )
}
