// react picks its development build unless NODE_ENV says otherwise. that build records a
// performance.measure() entry for every render, which node keeps forever, so a run of
// a few hours leaks hundreds of megabytes and dies. it is also slower.
// this must be evaluated before react is imported anywhere, so the ui bundle imports it first
process.env.NODE_ENV ??= 'production'
