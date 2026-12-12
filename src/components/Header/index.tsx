import './styles.scss';
import React from 'react';

interface Props {
  children?: React.ReactNode;
}

export default class Header extends React.PureComponent<Props> {
  render() {
    return <header className={'headerMain'}>{this.props.children}</header>;
  }
}
