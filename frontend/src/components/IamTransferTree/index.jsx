import { useState, useEffect, useCallback } from 'react';
import { theme, Transfer, Tree } from 'antd';
const isChecked = (selectedKeys, eventKey) => selectedKeys.includes(eventKey);

const getParentKey = (key, tree) => {
  let parentKey;
  for (let i = 0; i < tree.length; i++) {
    const node = tree[i];
    if (node.children) {
      if (node.children.some((item) => item.key === key)) {
        parentKey = node.key;
      } else if (getParentKey(key, node.children)) {
        parentKey = getParentKey(key, node.children);
      }
    }
  }
  return parentKey;
};

export default function TreeTransfer({ dataSource = [], ...restProps }) {
  const { token } = theme.useToken();
  const [targetKeys, setTargetKeys] = useState([]);
  const [expandedKeys, setExpandedKeys] = useState([]);
  const [searchValue, setSearchValue] = useState('');
  const [autoExpandParent, setAutoExpandParent] = useState(true);

  useEffect(() => {
    setTargetKeys(restProps.value || []);
  }, [restProps.value]);

  const transferDataSource = [];
  function flatten(list = []) {
    list.forEach((item) => {
      transferDataSource.push(item);
      flatten(item.children);
    });
  }
  flatten(dataSource);

  const onExpand = (newExpandedKeys) => {
    setExpandedKeys(newExpandedKeys);
    setAutoExpandParent(false);
  };

  const treeData = useCallback(
    (dataList) => {
      const loop = (data) =>
        data.map((item) => {
          const strTitle = item.title;
          const index = strTitle.indexOf(searchValue);
          const beforeStr = strTitle.substring(0, index);
          const afterStr = strTitle.slice(index + searchValue.length);
          const title =
            index > -1 ? (
              <span key={item.key}>
                {beforeStr}
                <span className="site-tree-search-value">{searchValue}</span>
                {afterStr}
              </span>
            ) : (
              <span key={item.key}>{strTitle}</span>
            );
          if (item.children) {
            return {
              title,
              key: item.key,
              children: loop(item.children),
              disabled: targetKeys.includes(item.key),
            };
          }

          return {
            title,
            disabled: targetKeys.includes(item.key),
            key: item.key,
          };
        });

      return loop(dataList);
    },
    [searchValue, targetKeys],
  );

  const onSearch = (direction, value) => {
    if (direction === 'left') {
      const newExpandedKeys = transferDataSource
        .map((item) => {
          if (item.title.indexOf(value) > -1) {
            return getParentKey(item.key, dataSource);
          }
          return null;
        })
        .filter((item, i, self) => !!(item && self.indexOf(item) === i));
      setExpandedKeys(newExpandedKeys);
      setSearchValue(value);
      setAutoExpandParent(true);
    }
  };

  return (
    <Transfer
      {...restProps}
      targetKeys={targetKeys}
      dataSource={transferDataSource}
      className="tree-transfer"
      render={(item) => item.title}
      showSearch
      onSearch={onSearch}
      onChange={(e) => {
        setTargetKeys(e);
        restProps?.onChange(e);
      }}
    >
      {({ direction, onItemSelect, selectedKeys }) => {
        if (direction === 'left') {
          const checkedKeys = [...selectedKeys, ...targetKeys];
          return (
            <div style={{ padding: token.paddingXS }}>
              <Tree
                onExpand={onExpand}
                blockNode
                checkable
                autoExpandParent={autoExpandParent}
                expandedKeys={expandedKeys}
                checkStrictly
                checkedKeys={checkedKeys}
                treeData={treeData(JSON.parse(JSON.stringify(dataSource)))}
                onCheck={(_, { node: { key } }) => {
                  onItemSelect(key, !isChecked(checkedKeys, key));
                }}
                onSelect={(_, { node: { key } }) => {
                  onItemSelect(key, !isChecked(checkedKeys, key));
                }}
              />
            </div>
          );
        }
      }}
    </Transfer>
  );
}
