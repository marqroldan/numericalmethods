import './styles.scss';
import React from 'react';

interface Props {
  children?: React.ReactNode;
}

export default class Sidebar extends React.PureComponent<Props> {
  render() {
    return <div className={'Sidebar'}>{this.props.children}</div>;
  }
}
