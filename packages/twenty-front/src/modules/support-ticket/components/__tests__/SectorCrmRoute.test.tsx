import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { SectorCrmRoute } from '../SectorCrmRoute';

jest.mock('@/object-metadata/hooks/useObjectMetadataItems', () => ({
  useObjectMetadataItems: () => ({ objectMetadataItems: [] }),
}));

jest.mock('@/support-ticket/hooks/useSectorCrmAccess', () => ({
  useSectorCrmAccess: () => ({ objectIds: [], tools: [] }),
}));

it.each([
  ['/settings/profile', 'settings'],
  ['/settings/profile/two-factor-authentication/totp', 'settings'],
  ['/settings/experience', 'settings'],
  ['/settings/app-preferences', 'settings'],
  ['/settings/members', 'tickets'],
  ['/settings/profile/unknown', 'tickets'],
  ['/objects/companies', 'tickets'],
])('limits access without a sector on %s', (url, expected) => {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={AppPath.MySupportTickets} element="tickets" />
        <Route
          path={AppPath.SettingsCatchAll}
          element={
            <SectorCrmRoute path={AppPath.Settings}>settings</SectorCrmRoute>
          }
        />
        <Route
          path={AppPath.RecordIndexPage}
          element={
            <SectorCrmRoute path={AppPath.RecordIndexPage}>crm</SectorCrmRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

  expect(screen.getByText(expected)).toBeInTheDocument();
});
