'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cx } from 'class-variance-authority';
import { useCombobox, useMultipleSelection } from 'downshift';
import { useAtomValue } from 'jotai';
import { ArrowDown, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { LabelDialog } from './LabelDialog';
import { hydratedLabelsAtom, type ILabel } from './state';

function getFilteredLabels(items: ILabel[], selectedItems: ILabel[], inputValue: string) {
  const lowerCasedInputValue = inputValue.toLowerCase();

  return items.filter(function filterItem(item) {
    const isSelected = selectedItems.find(({ uuid }) => uuid === item.uuid);
    const matchesQuery = item.title?.toLocaleLowerCase().includes(lowerCasedInputValue);

    return !isSelected && matchesQuery;
  });
}

export function LabelSelector() {
  const [inputValue, setInputValue] = useState('');
  const [selectedItems, setSelectedItems] = useState([]);
  const hydratedLabels = useAtomValue(hydratedLabelsAtom);

  const items = useMemo(
    () => getFilteredLabels(hydratedLabels, selectedItems, inputValue),
    [hydratedLabels, selectedItems, inputValue]
  );

  const { getSelectedItemProps, getDropdownProps, removeSelectedItem } = useMultipleSelection({
    selectedItems,
    onStateChange({ selectedItems: newSelectedItems, type }) {
      switch (type) {
        case useMultipleSelection.stateChangeTypes.SelectedItemKeyDownBackspace:
        case useMultipleSelection.stateChangeTypes.SelectedItemKeyDownDelete:
        case useMultipleSelection.stateChangeTypes.DropdownKeyDownBackspace:
        case useMultipleSelection.stateChangeTypes.FunctionRemoveSelectedItem:
          setSelectedItems(newSelectedItems);
          break;
        default:
          break;
      }
    },
  });
  const {
    isOpen,
    getToggleButtonProps,
    getMenuProps,
    getInputProps,
    highlightedIndex,
    getItemProps,
    selectedItem,
  } = useCombobox({
    items,
    itemToString(item) {
      return item ? item.title : '';
    },
    defaultHighlightedIndex: 0, // after selection, highlight the first item.
    selectedItem: null,
    inputValue,
    stateReducer(state, actionAndChanges) {
      const { changes, type } = actionAndChanges;

      switch (type) {
        case useCombobox.stateChangeTypes.InputKeyDownEnter:
        case useCombobox.stateChangeTypes.ItemClick:
          return {
            ...changes,
            isOpen: true, // keep the menu open after selection.
            highlightedIndex: 0, // with the first option highlighted.
          };
        default:
          return changes;
      }
    },
    onStateChange({ inputValue: newInputValue, type, selectedItem: newSelectedItem }) {
      switch (type) {
        case useCombobox.stateChangeTypes.InputKeyDownEnter:
        case useCombobox.stateChangeTypes.ItemClick:
        case useCombobox.stateChangeTypes.InputBlur:
          if (newSelectedItem) {
            setSelectedItems([...selectedItems, newSelectedItem]);
            setInputValue('');
          }
          break;

        case useCombobox.stateChangeTypes.InputChange:
          setInputValue(newInputValue);

          break;
        default:
          break;
      }
    },
  });

  const onLabelCreated = (label: ILabel) => {
    setSelectedItems([...selectedItems, label]);
    setInputValue('');
  };

  return (
    <div className="flex flex-col gap-2">
      <Label>Labels</Label>
      <div className="flex flex-row flex-wrap gap-1">
        {selectedItems.map(function renderSelectedItem(selectedItemForRender, index) {
          return (
            <Badge
              key={`selected-item-${index}`}
              {...getSelectedItemProps({
                selectedItem: selectedItemForRender,
                index,
              })}>
              {selectedItemForRender.title}
              <span
                role="button"
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  removeSelectedItem(selectedItemForRender);
                }}>
                <X size="15" />
              </span>
            </Badge>
          );
        })}
      </div>
      <div className="inline-flex gap-2 items-center flex-wrap">
        <div className="flex gap-2 grow relative">
          <Input
            placeholder="Select labels"
            className="w-full"
            {...getInputProps(getDropdownProps({ preventKeyAction: isOpen }))}
          />
          <Button variant="outline" className="px-2" {...getToggleButtonProps()}>
            <ArrowDown />
          </Button>

          <ul
            className={`absolute w-inherit bg-white mt-1 shadow-md max-h-80 overflow-auto p-0 z-10 top-[100%] left-0 ${
              !(isOpen && items.length) && 'hidden'
            }`}
            {...getMenuProps()}>
            {isOpen &&
              items.map((item, index) => (
                <li
                  className={cx(
                    highlightedIndex === index && 'bg-green-800 text-white',
                    selectedItem === item && 'font-bold',
                    'py-2 px-3 shadow-sm flex flex-col'
                  )}
                  key={`${item.value}${index}`}
                  {...getItemProps({ item, index })}>
                  <span>{item.title}</span>
                  <span className="text-sm text-gray-700">{item.author}</span>
                </li>
              ))}
          </ul>
        </div>
      </div>

      {items.length === 0 && (
        <div className="flex flex-col gap-2">
          {inputValue ? (
            <span>
              Label <span className="font-bold">{inputValue}</span> does not exist.
            </span>
          ) : (
            <span>Missing labels?</span>
          )}
          <LabelDialog title={inputValue} onCreated={onLabelCreated} />
        </div>
      )}
    </div>
  );
}
