'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cx } from 'class-variance-authority';
import { useCombobox, useMultipleSelection } from 'downshift';
import { createStore, useAtom, useAtomValue } from 'jotai';
import { RESET } from 'jotai/utils';
import { ArrowDown, X } from 'lucide-react';
import { memo, useEffect, useState } from 'react';

import { formatContextUrl } from './formatContextUrl';
import { LabelDialog } from './LabelDialog';
import {
  labelIdsAtom,
  labelSelectorDropdownItemsAtom,
  labelSelectorEmptyStateTypeAtom,
  labelSelectorQueryAtom,
  selectedLabelIdsAtom,
  selectedLabelsAtom,
} from './state';

interface Props {
  onChange: (labelIds: string[]) => void;
  initialValue: string[];
}

export const LabelSelector = memo((props: Props) => {
  const { onChange, initialValue } = props;
  const [store] = useState(createStore());
  const [inputValue, setInputValue] = useAtom(labelSelectorQueryAtom, { store });
  const [selectedLabelIds, setSelectedLabelIds] = useAtom(selectedLabelIdsAtom, { store });
  const selectedLabels = useAtomValue(selectedLabelsAtom, { store });
  const dropdownItems = useAtomValue(labelSelectorDropdownItemsAtom, { store });
  const labelSelectorEmptyStateType = useAtomValue(labelSelectorEmptyStateTypeAtom, { store });
  const globalLabelIds = useAtomValue(labelIdsAtom);
  const [, setLabelIds] = useAtom(labelIdsAtom, { store });

  useEffect(() => {
    // Poor man's state syncing
    setLabelIds([...globalLabelIds]);
  }, [globalLabelIds, setLabelIds]);

  useEffect(() => {
    setSelectedLabelIds(initialValue);

    return () => {
      setSelectedLabelIds(RESET);
      setInputValue(RESET);
    };
  }, [initialValue, setInputValue, setSelectedLabelIds]);

  const handleSelectedItems = (items: string[]) => {
    setSelectedLabelIds(items);
    onChange(items);
  };

  const { getSelectedItemProps, getDropdownProps, removeSelectedItem } = useMultipleSelection({
    selectedItems: selectedLabelIds,
    onStateChange({ selectedItems: newSelectedItems, type }) {
      switch (type) {
        case useMultipleSelection.stateChangeTypes.SelectedItemKeyDownBackspace:
        case useMultipleSelection.stateChangeTypes.SelectedItemKeyDownDelete:
        case useMultipleSelection.stateChangeTypes.DropdownKeyDownBackspace:
        case useMultipleSelection.stateChangeTypes.FunctionRemoveSelectedItem:
          handleSelectedItems(newSelectedItems || []);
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
  } = useCombobox({
    items: dropdownItems,
    itemToString(item) {
      return item?.title || '';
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
            isOpen: true,
            highlightedIndex: 0,
          };
        default:
          return changes;
      }
    },
    onStateChange({ inputValue: newInputValue = '', type, selectedItem: newSelectedItem }) {
      switch (type) {
        case useCombobox.stateChangeTypes.InputKeyDownEnter:
        case useCombobox.stateChangeTypes.ItemClick:
        case useCombobox.stateChangeTypes.InputBlur:
          if (newSelectedItem) {
            handleSelectedItems([...selectedLabelIds, newSelectedItem.uuid]);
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

  const onLabelCreated = (labelId: string) => {
    handleSelectedItems([...selectedLabelIds, labelId]);
    setInputValue('');
  };

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={getInputProps().id}>Labels</Label>
      {selectedLabels.length > 0 && (
        <div className="flex flex-row flex-wrap gap-1">
          {selectedLabels.map(function renderSelectedItem(selectedItemForRender, index) {
            return (
              <Badge
                key={`selected-item-${index}`}
                {...getSelectedItemProps({
                  selectedItem: selectedItemForRender.uuid,
                  index,
                })}>
                {selectedItemForRender.title}
                <span
                  role="button"
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeSelectedItem(selectedItemForRender.uuid);
                  }}>
                  <X size="15" />
                </span>
              </Badge>
            );
          })}
        </div>
      )}

      <Popover open={true}>
        <PopoverAnchor>
          <div className="flex gap-2 grow relative">
            <Input
              placeholder="Select labels"
              className="w-full"
              {...getInputProps(getDropdownProps({ preventKeyAction: isOpen }))}
            />
            <Button variant="outline" type="button" className="px-2" {...getToggleButtonProps()}>
              <ArrowDown />
            </Button>
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          className={cx(
            !(isOpen && dropdownItems.length) && 'hidden',
            'z-[100]',
            'p-0',
            '!pointer-events-auto'
          )}>
          <ul {...getMenuProps()} className="p-0 max-h-[150] overflow-hidden">
            {isOpen &&
              dropdownItems.map((item, index) => (
                <li
                  className={cx(
                    highlightedIndex === index && 'bg-green-800 text-white',
                    'py-2 px-3 shadow-sm flex flex-col cursor-pointer'
                  )}
                  key={`${item.title}${index}`}
                  {...getItemProps({ item, index })}>
                  <span>{item.title}</span>
                  <span className="text-xs opacity-50 flex flex-col gap-1">
                    {item.context?.map((url) => (
                      <span key={url.uuid}>{formatContextUrl(url, false)}</span>
                    ))}
                  </span>
                </li>
              ))}
          </ul>
        </PopoverContent>
      </Popover>

      {dropdownItems.length === 0 && (
        <div className="flex flex-col gap-2">
          {labelSelectorEmptyStateType === 'duplicate' && (
            <span>{`You've already selected a label with this title.`}</span>
          )}
          {labelSelectorEmptyStateType === 'suggestion' && (
            <span>
              Label <span className="font-bold">{inputValue}</span> does not exist.
            </span>
          )}
          {labelSelectorEmptyStateType === 'empty' && <span>Missing labels?</span>}

          <LabelDialog
            title={labelSelectorEmptyStateType === 'suggestion' ? inputValue : ''}
            onCreated={onLabelCreated}
          />
        </div>
      )}
    </div>
  );
});

LabelSelector.displayName = 'LabelSelector';
