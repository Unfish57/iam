import React from 'react';
import { Tag, theme } from 'antd';

const DictTag = (props) => {
  const { useToken } = theme;
  const { token } = useToken();
  function getDictColor(type) {
    switch (type) {
      case 'primary':
        return token.colorPrimary;
      case 'success':
        return token.colorSuccess;
      case 'info':
        return token.blue;
      case 'warning':
        return token.colorWarning;
      case 'danger':
        return token.colorError;
      case 'default':
      default:
        return token.colorText;
    }
  }

  function getDictLabelByValue(value) {
    if (value === undefined) {
      return '';
    }
    if (props.enums) {
      const item = props.enums[value];
      return item?.label ?? item?.text ?? String(value);
    }
    if (props.options) {
      if (!Array.isArray(props.options)) {
        return '';
      }
      for (const item of props.options) {
        if (item.value === value) {
          return item?.text;
        }
      }
    }
    return String(props.value);
  }

  function getDictListClassByValue(value) {
    if (value === undefined) {
      return 'default';
    }
    if (props.enums) {
      const item = props.enums[value];
      return item?.listClass || 'default';
    }
    if (props.options) {
      if (!Array.isArray(props.options)) {
        return 'default';
      }
      for (const item of props.options) {
        if (item.value === value) {
          return item?.listClass || 'default';
        }
      }
    }
    return String(props.value);
  }

  const getTagColor = () => {
    return getDictColor(getDictListClassByValue(props.value).toLowerCase());
  };

  const getTagText = () => {
    return getDictLabelByValue(props.value);
  };

  return <Tag color={getTagColor()}>{getTagText()}</Tag>;
};

export default DictTag;
