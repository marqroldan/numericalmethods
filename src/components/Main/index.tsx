import './styles.scss';
import React from 'react';

interface Props {
  children?: React.ReactNode;
}

export default class Main extends React.PureComponent<Props> {
  render() {
    return <main className={'mainPrimary'}>{this.props.children}</main>;
  }
}
