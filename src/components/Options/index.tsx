import './styles.scss';
import React from 'react';

interface IOptions {
  label: string | number;
  value: string | number;
}

interface Props {
  options: IOptions[];
  value: string | number;
  onChangeValue: (value: string | number) => void;
}

interface State {
  expanded: boolean;
}

const unknownObj = {
  label: '?',
  value: '',
};

export default class Options extends React.PureComponent<Props, State> {
  state: State = {
    expanded: false,
  };

  updateVisual = () => {
    const { options, value } = this.props;

    if (Array.isArray(options) && options.length > 0 && !value) {
      this.selectItem(options[0])();
    }
  };

  componentDidMount() {
    this.updateVisual();
  }

  toggle = () => {
    this.setState((state) => ({
      expanded: !state.expanded,
    }));
  };

  selectItem = (item: IOptions) => () => {
    if (typeof this.props.onChangeValue === 'function') {
      this.props.onChangeValue(item.value);
    }
  };

  renderItem = (item: IOptions, index: number) => {
    return (
      <div
        onClick={this.selectItem(item)}
        className={
          item.value === this.props.value
            ? 'Options__item Options__item--selected'
            : 'Options__item'
        }
        key={`${index}_`}
      >
        {item.label}
      </div>
    );
  };

  render() {
    const className = this.state.expanded
      ? 'Options Options--expanded'
      : 'Options';

    const options = Array.isArray(this.props.options) ? this.props.options : [];
    const selectedItem =
      options.find((option) => option.value === this.props.value) || unknownObj;

    return (
      <div className={className} onClick={this.toggle}>
        {this.state.expanded
          ? options.length
            ? options.map(this.renderItem)
            : 'Invalid options'
          : selectedItem.label}
      </div>
    );
  }
}
