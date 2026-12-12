import React from 'react';

export default class Text extends React.PureComponent<
  React.HTMLAttributes<HTMLSpanElement>
> {
  render() {
    const { className, children } = this.props;
    return <span className={className}>{children}</span>;
  }
}
