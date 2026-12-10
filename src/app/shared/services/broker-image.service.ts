import { Injectable } from '@angular/core';
import {
  AccountsService,
  BrokerService,
  ModelsAccount,
  ModelsBroker,
  ModelsBrokerUser,
  TransactionsService,
  ModelsTransaction,
  ModelsTransactionPage,
  ModelsTransactionType,
  ModelsTransactionSource,
} from "@core/api";
import {catchError, forkJoin, map, Observable, of, switchMap, tap} from "rxjs";
import {BrokerImageStore} from "@shared/stores/broker-image.service";

// Export a type that extends BrokersBroker and adds an imageUrl property
export type BrokerWithImage = ModelsBroker & { imageUrl?: string };
export type UserBrokerWithImage = Omit<ModelsBrokerUser, 'broker'> & { broker: BrokerWithImage };
export type TransactionWithImage = Omit<ModelsTransaction, 'broker'> & { broker: BrokerWithImage };
export type AccountWithImage = Omit<ModelsAccount, 'broker'> & { broker: BrokerWithImage };
export interface TransactionPageWithImage {
  items: TransactionWithImage[];
  total: number;
  page: number;
  pageSize: number;
}
export type TransactionSort = 'date' | '-date' | 'price' | '-price' | 'quantity' | '-quantity' | 'asset' | '-asset';

/** Arguments of `GET /transaction` (pagination, filters and sort). */
export interface TransactionQuery {
  page?: number;
  pageSize?: number;
  brokerId?: string[];
  accountId?: string[];
  assetId?: string[];
  type?: ModelsTransactionType[];
  source?: ModelsTransactionSource[];
  currency?: string[];
  minAmount?: string;
  minQuantity?: string;
  maxQuantity?: string;
  maxAmount?: string;
  syncRunId?: string;
  importId?: string;
  from?: string;
  to?: string;
  search?: string;
  sort?: TransactionSort;
}

@Injectable({
  providedIn: 'root'
})
export class BrokerImageService {

  constructor(
    private brokerImageStore: BrokerImageStore,
    private brokerService: BrokerService,
    private transactionService: TransactionsService,
    private accountsService: AccountsService,
  ) {}

  /** Returns the broker with its (cached) image url. */
  getBrokerWithImage(broker: ModelsBroker | undefined): Observable<BrokerWithImage> {
    if (!broker?.id || !broker.image_id) {
      return of({...broker, imageUrl: undefined});
    }
    const cachedImage = this.brokerImageStore.brokerImages.get(broker.image_id);
    if (cachedImage) {
      return of({...broker, imageUrl: cachedImage});
    }
    return this.brokerService.getBrokerImage(broker.id, broker.image_id).pipe(
      map(image => {
        const imageUrl = URL.createObjectURL(image);
        this.brokerImageStore.brokerImages.set(broker.image_id!, imageUrl);
        return {...broker, imageUrl};
      }),
      catchError(() => of({...broker, imageUrl: undefined})),
    );
  }

  /** Returns the user's accounts with the image of their broker (archived ones only if requested). */
  getAccountsWithImages(includeArchived = false): Observable<AccountWithImage[]> {
    return this.accountsService.listAccounts(includeArchived ? true : false).pipe(
      switchMap((accounts: ModelsAccount[]) => {
        if (!accounts.length) {
          return of([] as AccountWithImage[]);
        }
        // One image request per broker (not per account)
        const brokers = new Map<string, ModelsBroker>();
        accounts.forEach(account => {
          if (account.broker?.id) {
            brokers.set(account.broker.id, account.broker);
          }
        });
        const brokerIds = [...brokers.keys()];
        const images$ = brokerIds.length
          ? forkJoin(brokerIds.map(id => this.getBrokerWithImage(brokers.get(id))))
          : of([] as BrokerWithImage[]);
        return images$.pipe(map(withImages => {
          const byId = new Map(withImages.map(b => [b.id, b]));
          return accounts.map(account => ({
            ...account,
            broker: (account.broker?.id ? byId.get(account.broker.id) : undefined) ?? {...account.broker},
          }) as AccountWithImage);
        }));
      })
    );
  }

  getBrokersWithImages(enabledOnly?: boolean): Observable<BrokerWithImage[]> {
    // Fetch brokers from the service
    return this.brokerService.listBrokers(enabledOnly ? 'true' : 'false').pipe(
      switchMap((brokers: ModelsBroker[]) => {
        // For each broker, fetch the corresponding image
        const brokerImageRequests = brokers.map(broker => {
          // If the broker does not have an image, return the broker as is
          if (!broker.image_id) {
            return of(broker);
          }

          // Check if the broker image is already cached
          const cachedImage = this.brokerImageStore.brokerImages.get(broker.image_id);
          if (cachedImage) {
            return of({
              ...broker,
              imageUrl: cachedImage
            });
          }

          // Fetch the broker image and map it to the broker
          return this.brokerService.getBrokerImage(broker.id!, broker.image_id).pipe(
            map(image => {
              const imageUrl = URL.createObjectURL(image);
              // Cache the image for future use
              this.brokerImageStore.brokerImages?.set(broker.image_id!, imageUrl);
              return {
                ...broker,
                imageUrl
              };
            })
          )
        });

        // Combine all image requests into a single observable
        return forkJoin(brokerImageRequests).pipe(
          // Cache the brokers with images and return them
          tap({
            next: brokersWithImages => brokersWithImages
          })
        );
      })
    );
  }

  getUsersBrokersWithImages(): Observable<UserBrokerWithImage[]> {
    // Fetch brokers from the service
    return this.brokerService.listUserBrokers().pipe(

      switchMap((userBrokers: ModelsBrokerUser[]) => {
        // For each userBroker, fetch the corresponding image
        const userBrokerImageRequests = userBrokers.map(userBroker => {
          // If the broker does not have an image, return the broker as is
          if (!userBroker.broker?.image_id) {
            return of({
              ...userBroker,
              broker: {
                ...userBroker.broker,
                imageUrl: undefined
              }
            } as UserBrokerWithImage);
          }

          // Check if the broker image is already cached
          const cachedImage = this.brokerImageStore.brokerImages.get(userBroker.broker.image_id);
          if (cachedImage) {
            return of({
              ...userBroker,
              broker: {
                ...userBroker.broker,
                imageUrl: cachedImage
              }
            } as UserBrokerWithImage);
          }

          // Fetch the broker image and map it to the broker
          return this.brokerService.getBrokerImage(userBroker.broker.id!, userBroker.broker.image_id).pipe(
            map(image => {
              const imageUrl = URL.createObjectURL(image);
              if (userBroker.broker?.image_id) {
                // Cache the image for future use
                this.brokerImageStore.brokerImages?.set(userBroker.broker.image_id!, imageUrl);
              }
              return {
                ...userBroker,
                broker: {
                  ...userBroker.broker,
                  imageUrl
                }
              } as UserBrokerWithImage;
            })
          );
        });

        // Combine all image requests into a single observable
        return forkJoin(userBrokerImageRequests).pipe(
          // Cache the brokers with images and return them
          tap({
            next: brokersWithImages => brokersWithImages
          })
        );
      })
    );
  }

  cacheImagesAndGetTransactionsWithImages(query: TransactionQuery = {}): Observable<TransactionPageWithImage> {

    // Note : cache the user brokers images first, so that the transactions of a page don't request the same image
    // multiple times.

    return this.brokerImageStore.brokerImages.size === 0
      ? this.getUsersBrokersWithImages().pipe(switchMap(() => this.getTransactionsWithImages(query)))
      : this.getTransactionsWithImages(query);
  }

  private getTransactionsWithImages(query: TransactionQuery): Observable<TransactionPageWithImage> {

    // Fetch a page of transactions from the service
    return this.transactionService.getTransactions(
      query.page, query.pageSize, query.accountId, query.brokerId, query.assetId, query.type, query.source, query.currency,
      query.minAmount, query.maxAmount, query.minQuantity, query.maxQuantity, query.syncRunId, query.importId, query.from, query.to, query.search, query.sort
    ).pipe(
      switchMap((page: ModelsTransactionPage) => {
        const transactions = page.items ?? [];

        // For each transaction, fetch the corresponding image
        const transactionImageRequests = transactions.map(transaction =>
          this.mapTransactionWithImage(transaction)
        );

        // Combine all image requests into a single observable (forkJoin of nothing never emits)
        const items$ = transactionImageRequests.length ? forkJoin(transactionImageRequests) : of([]);
        return items$.pipe(
          map(items => ({
            items,
            total: page.total ?? items.length,
            page: page.page ?? 1,
            pageSize: page.page_size ?? items.length,
          }))
        );
      })
    );
  }

  getTransactionWithImage(transactionId: string): Observable<TransactionWithImage> {
    return this.transactionService.getTransaction(transactionId).pipe(
      switchMap(transaction => this.mapTransactionWithImage(transaction))
    );
  }

  private mapTransactionWithImage(transaction: ModelsTransaction): Observable<TransactionWithImage> {
    // If the broker does not have an image, return the broker as is
    if (!transaction.broker?.image_id) {
      return of({
        ...transaction,
        broker: {
          ...transaction.broker,
          imageUrl: undefined
        }
      } as TransactionWithImage);
    }

    // Check if the broker image is already cached
    const cachedImage = this.brokerImageStore.brokerImages.get(transaction.broker!.image_id!);
    if (cachedImage) {
      return of({
        ...transaction,
        broker: {
          ...transaction.broker,
          imageUrl: cachedImage
        }
      } as TransactionWithImage);
    }

    // Fetch the broker image and map it to the broker
    return this.brokerService.getBrokerImage(transaction.broker.id!, transaction.broker.image_id).pipe(
      map(image => {
        const imageUrl = URL.createObjectURL(image);
        if (transaction.broker?.image_id) {
          // Cache the image for future use
          this.brokerImageStore.brokerImages?.set(transaction.broker.image_id, imageUrl);
        }
        return {
          ...transaction,
          broker: {
            ...transaction.broker,
            imageUrl
          }
        } as TransactionWithImage;
      })
    );
  }
}
